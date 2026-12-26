import asyncio
from datetime import date
import logging
import threading
from typing import Annotated

import anyio
from dotenv import load_dotenv
from fastapi import Depends, FastAPI, HTTPException, Request, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field, model_validator

load_dotenv()

from app.auth.firebase_auth import FirebaseUser, get_current_user
from app.config import get_settings
from app.services.firebase_service import download_image
from app.services.inference_service import run_inference
from app.utils.security import RateLimiter, fetch_safe_image_bytes

settings = get_settings()

app = FastAPI(
    title="AETHER-SAR Local API",
    docs_url="/docs" if settings.enable_api_docs else None,
    redoc_url="/redoc" if settings.enable_api_docs else None,
    openapi_url="/openapi.json" if settings.enable_api_docs else None,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=False,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type"],
)

_rate_limiter = RateLimiter(
    max_requests=settings.rate_limit_requests,
    window_seconds=settings.rate_limit_window_seconds,
)
_infer_semaphore = asyncio.Semaphore(max(1, settings.max_concurrent_inferences))
_gee_lock = threading.Lock()


@app.middleware("http")
async def security_headers_and_size_guard(request: Request, call_next):
    content_length = request.headers.get("content-length")
    if content_length and content_length.isdigit() and int(content_length) > settings.max_request_body_bytes:
        return JSONResponse(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            content={"detail": "Request payload exceeds maximum allowed size"},
        )

    response = await call_next(request)
    response.headers.setdefault("X-Content-Type-Options", "nosniff")
    response.headers.setdefault("X-Frame-Options", "DENY")
    response.headers.setdefault("Referrer-Policy", "strict-origin-when-cross-origin")
    response.headers.setdefault("Permissions-Policy", "geolocation=(), camera=(), microphone=()")
    if request.url.path.startswith("/api/"):
        response.headers.setdefault("Cache-Control", "no-store")
    return response


async def get_rate_limited_user(
    request: Request,
    user: Annotated[FirebaseUser, Depends(get_current_user)],
) -> FirebaseUser:
    client_host = request.client.host if request.client else "unknown"
    _rate_limiter.check(f"{user.uid}:{client_host}")
    return user


class PredictRequest(BaseModel):
    sar_url: str = Field(..., min_length=1, max_length=2048)
    optical_url: str = Field(..., min_length=1, max_length=2048)


class FetchLiveRequest(BaseModel):
    lat: float = Field(..., ge=-90.0, le=90.0, allow_inf_nan=False)
    lng: float = Field(..., ge=-180.0, le=180.0, allow_inf_nan=False)
    date_start: date
    date_end: date
    prefer_cloudy: bool = False

    @model_validator(mode="after")
    def validate_dates(self) -> "FetchLiveRequest":
        if self.date_start < date(2015, 1, 1):
            raise ValueError("date_start must be on or after 2015-01-01")
        if self.date_start > self.date_end:
            raise ValueError("date_start must not be after date_end")
        return self


class EnhanceRequest(BaseModel):
    image_url: str = Field(..., min_length=1, max_length=14_000_000)


def ensure_gee() -> None:
    import os
    import ee

    if ee.data.is_initialized():
        return
    with _gee_lock:
        if ee.data.is_initialized():
            return
        cfg = get_settings()
        if cfg.gee_credentials_json:
            ee.Initialize(ee.ServiceAccountCredentials("", key_data=cfg.gee_credentials_json))
            return

        cred_path = cfg.gee_credentials_path
        if not os.path.exists(cred_path):
            secret_path = f"/etc/secrets/{os.path.basename(cred_path)}"
            if os.path.exists(secret_path):
                cred_path = secret_path

        if os.path.exists(cred_path):
            ee.Initialize(ee.ServiceAccountCredentials("", key_file=cred_path))
        else:
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="Earth Engine service is not configured",
            )


def _fetch_live_scenes_sync(
    lat: float,
    lng: float,
    date_start: str,
    date_end: str,
    prefer_cloudy: bool = False,
) -> tuple[str, str, str, str]:
    import ee

    ensure_gee()
    point = ee.Geometry.Point([lng, lat])
    region = point.buffer(5000).bounds()

    def pick_image(col_id: str, base_filters: list, bands: list[str], sort_prop: str, asc: bool = True):
        col = ee.ImageCollection(col_id).filterBounds(point)
        for f in base_filters:
            col = col.filter(f)
        windowed = col.filterDate(date_start, date_end)
        if windowed.limit(1).size().getInfo() > 0:
            return windowed.select(bands).sort(sort_prop, asc).first()
        latest = col.filterDate("2020-01-01", date_end)
        if latest.limit(1).size().getInfo() > 0:
            return latest.select(bands).sort("system:time_start", False).first()
        return None

    s1_dual = pick_image(
        "COPERNICUS/S1_GRD",
        [
            ee.Filter.listContains("transmitterReceiverPolarisation", "VV"),
            ee.Filter.listContains("transmitterReceiverPolarisation", "VH"),
            ee.Filter.eq("instrumentMode", "IW"),
        ],
        ["VV", "VH"],
        "system:time_start",
        False,
    )
    s1 = s1_dual or pick_image(
        "COPERNICUS/S1_GRD",
        [
            ee.Filter.listContains("transmitterReceiverPolarisation", "VV"),
            ee.Filter.eq("instrumentMode", "IW"),
        ],
        ["VV"],
        "system:time_start",
        False,
    )
    s2_bands = ["B4", "B3", "B2", "MSK_CLDPRB", "SCL"]
    if prefer_cloudy:
        s2 = pick_image(
            "COPERNICUS/S2_SR_HARMONIZED",
            [
                ee.Filter.gte("CLOUDY_PIXEL_PERCENTAGE", 40),
                ee.Filter.lte("CLOUDY_PIXEL_PERCENTAGE", 90),
            ],
            s2_bands,
            "CLOUDY_PIXEL_PERCENTAGE",
            False,
        ) or pick_image(
            "COPERNICUS/S2_SR_HARMONIZED",
            [ee.Filter.lt("CLOUDY_PIXEL_PERCENTAGE", 100)],
            s2_bands,
            "CLOUDY_PIXEL_PERCENTAGE",
            False,
        )
    else:
        s2 = pick_image(
            "COPERNICUS/S2_SR_HARMONIZED",
            [ee.Filter.lt("CLOUDY_PIXEL_PERCENTAGE", 100)],
            s2_bands,
            "CLOUDY_PIXEL_PERCENTAGE",
            True,
        )

    if s1 is None or s2 is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="No satellite data found for these coordinates and dates.",
        )

    sar_url = s1.visualize(bands=["VV"], min=-20, max=0, palette=["000000", "ffffff"]).getThumbURL(
        {"dimensions": "512x512", "region": region, "crs": "EPSG:3857", "format": "png"}
    )
    sar_model_url = (
        s1_dual.visualize(bands=["VV", "VH"], min=-25, max=0).getThumbURL(
            {"dimensions": "512x512", "region": region, "crs": "EPSG:3857", "format": "png"}
        )
        if s1_dual is not None
        else sar_url
    )
    optical_url = s2.visualize(bands=["B4", "B3", "B2"], min=0, max=3000).getThumbURL(
        {"dimensions": "512x512", "region": region, "crs": "EPSG:3857", "format": "png"}
    )
    scl = s2.select("SCL")
    cloud_prob = (
        s2.select("MSK_CLDPRB")
        .divide(100.0)
        .max(scl.eq(8).Or(scl.eq(9)).Or(scl.eq(10)).toFloat().multiply(0.85))
        .max(scl.eq(3).toFloat().multiply(0.65))
    )
    cloud_mask_url = cloud_prob.visualize(min=0, max=1, palette=["000000", "ffffff"]).getThumbURL(
        {"dimensions": "384x384", "region": region, "crs": "EPSG:3857", "format": "png"}
    )
    return sar_url, sar_model_url, optical_url, cloud_mask_url


def _analyze_land_sync(lat: float, lng: float, date_end: str) -> dict:
    import ee

    ensure_gee()
    point = ee.Geometry.Point([lng, lat])
    region = point.buffer(5000).bounds()

    image = (
        ee.ImageCollection("COPERNICUS/S2_SR_HARMONIZED")
        .filterBounds(region)
        .filterDate("2023-01-01", date_end)
        .filter(ee.Filter.lt("CLOUDY_PIXEL_PERCENTAGE", 5))
        .sort("CLOUDY_PIXEL_PERCENTAGE")
        .first()
    )

    if not image:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="No cloud-free optical scene available for land analysis",
        )

    ndvi = image.normalizedDifference(["B8", "B4"]).rename("NDVI")
    ndwi = image.normalizedDifference(["B3", "B8"]).rename("NDWI")

    water_mask = ndwi.gt(0.05)
    veg_mask = ndvi.gt(0.6).And(water_mask.Not())
    farm_mask = ndvi.gt(0.25).And(ndvi.lte(0.6)).And(water_mask.Not())
    urban_mask = ndvi.lte(0.25).And(water_mask.Not())

    classified = (
        ee.Image(0)
        .where(water_mask, 1)
        .where(veg_mask, 2)
        .where(farm_mask, 3)
        .where(urban_mask, 4)
        .rename("class")
    )

    stats = classified.reduceRegion(
        reducer=ee.Reducer.frequencyHistogram(),
        geometry=region,
        scale=30,
        maxPixels=1e9,
    ).getInfo()

    seg_vis = classified.updateMask(classified.neq(0)).visualize(
        min=1,
        max=4,
        palette=["0000FF", "00FF00", "FFFF00", "FF0000"],
    )
    segmentation_url = seg_vis.getThumbURL(
        {"dimensions": "512x512", "region": region, "crs": "EPSG:3857", "format": "png"}
    )

    counts = stats.get("class", {})
    water_px = counts.get("1", 0)
    veg_px = counts.get("2", 0)
    farm_px = counts.get("3", 0)
    urban_px = counts.get("4", 0)

    total = water_px + veg_px + farm_px + urban_px
    if total == 0:
        return {"farmland": 0, "urban": 0, "water": 0, "vegetation": 0, "segmentation_url": None}

    return {
        "farmland": round((farm_px / total) * 100),
        "urban": round((urban_px / total) * 100),
        "water": round((water_px / total) * 100),
        "vegetation": round((veg_px / total) * 100),
        "segmentation_url": segmentation_url,
    }


def _fetch_3d_sync(lat: float, lng: float) -> dict:
    import ee

    ensure_gee()
    point = ee.Geometry.Point([lng, lat])
    region = point.buffer(5000).bounds()

    dem = ee.Image("NASA/NASADEM_HGT/001").select("elevation")
    stats = dem.reduceRegion(
        reducer=ee.Reducer.minMax(),
        geometry=region,
        scale=30,
        maxPixels=1e9,
    ).getInfo()

    min_elev = stats.get("elevation_min", 0)
    max_elev = stats.get("elevation_max", 1000)

    heightmap_url = dem.visualize(
        min=min_elev,
        max=max_elev,
        palette=["000000", "ffffff"],
    ).getThumbURL(
        {"dimensions": "512x512", "region": region, "crs": "EPSG:3857", "format": "png"}
    )

    return {
        "heightmap_url": heightmap_url,
        "min_elev": min_elev,
        "max_elev": max_elev,
    }


@app.post("/api/enhance")
async def enhance_endpoint(
    req: EnhanceRequest,
    user: Annotated[FirebaseUser, Depends(get_rate_limited_user)],
):
    del user
    from models.upscaler import enhance_image_base64

    try:
        image_bytes = await fetch_safe_image_bytes(
            req.image_url,
            max_bytes=settings.max_image_bytes,
            timeout=30.0,
        )
        async with _infer_semaphore:
            enhanced_b64 = await asyncio.wait_for(
                anyio.to_thread.run_sync(enhance_image_base64, image_bytes),
                timeout=30.0,
            )
        return {"enhanced_url": enhanced_b64}
    except HTTPException:
        raise
    except TimeoutError as exc:
        logging.warning("Image enhancement timed out")
        raise HTTPException(
            status_code=status.HTTP_504_GATEWAY_TIMEOUT,
            detail="Image enhancement timed out",
        ) from exc
    except Exception:
        logging.exception("Enhancement failed")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Image enhancement failed",
        )


@app.post("/api/predict")
async def predict(
    req: PredictRequest,
    user: Annotated[FirebaseUser, Depends(get_rate_limited_user)],
):
    try:
        async with _infer_semaphore:
            result = await asyncio.wait_for(
                run_inference(sar_url=req.sar_url, optical_url=req.optical_url, user_id=user.uid),
                timeout=60.0,
            )
        return {
            "prediction_id": result["run_id"],
            "cloud_free_url": result["cloud_free_url"],
            "uncertainty_url": result["uncertainty_url"],
            "run_id": result["run_id"],
            "mode": result["mode"],
        }
    except HTTPException:
        raise
    except TimeoutError as exc:
        logging.warning("Inference timed out for user %s", user.uid)
        raise HTTPException(
            status_code=status.HTTP_504_GATEWAY_TIMEOUT,
            detail="Inference timed out",
        ) from exc
    except Exception:
        logging.exception("Inference failed")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Inference failed",
        )


@app.post("/api/fetch_live")
async def fetch_live(
    req: FetchLiveRequest,
    user: Annotated[FirebaseUser, Depends(get_rate_limited_user)],
):
    try:
        sar_url, sar_model_url, optical_url, cloud_mask_url = await asyncio.wait_for(
            anyio.to_thread.run_sync(
                _fetch_live_scenes_sync,
                req.lat,
                req.lng,
                req.date_start.isoformat(),
                req.date_end.isoformat(),
                req.prefer_cloudy,
            ),
            timeout=45.0,
        )
    except HTTPException:
        raise
    except TimeoutError as exc:
        logging.warning("GEE live fetch timed out")
        raise HTTPException(
            status_code=status.HTTP_504_GATEWAY_TIMEOUT,
            detail="Satellite scene fetch timed out",
        ) from exc
    except Exception:
        logging.exception("GEE fetch failed")
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Failed to retrieve satellite imagery",
        )

    try:
        async with _infer_semaphore:
            result = await asyncio.wait_for(
                run_inference(
                    sar_url=sar_url,
                    optical_url=optical_url,
                    user_id=user.uid,
                    sar_model_url=sar_model_url,
                    cloud_mask_url=cloud_mask_url,
                ),
                timeout=60.0,
            )
        return {
            "prediction_id": result["run_id"],
            "cloud_free_url": result["cloud_free_url"],
            "uncertainty_url": result["uncertainty_url"],
            "run_id": result["run_id"],
            "mode": result["mode"] + " (live fetch)",
            "sar_url": sar_url,
            "optical_url": optical_url,
            "lat": req.lat,
            "lng": req.lng,
            "buffer_km": 5,
        }
    except HTTPException:
        raise
    except TimeoutError as exc:
        logging.warning("Live inference timed out")
        raise HTTPException(
            status_code=status.HTTP_504_GATEWAY_TIMEOUT,
            detail="Cloud removal inference timed out",
        ) from exc
    except Exception:
        logging.exception("Live inference failed")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Cloud removal inference failed",
        )


@app.post("/api/analyze_land")
async def analyze_land(
    req: FetchLiveRequest,
    user: Annotated[FirebaseUser, Depends(get_rate_limited_user)],
):
    del user
    try:
        return await asyncio.wait_for(
            anyio.to_thread.run_sync(
                _analyze_land_sync,
                req.lat,
                req.lng,
                req.date_end.isoformat(),
            ),
            timeout=45.0,
        )
    except HTTPException:
        raise
    except TimeoutError as exc:
        logging.warning("Land analysis timed out")
        raise HTTPException(
            status_code=status.HTTP_504_GATEWAY_TIMEOUT,
            detail="Land cover analysis timed out",
        ) from exc
    except Exception:
        logging.exception("Land analysis failed")
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Land cover analysis unavailable",
        )


@app.post("/api/fetch_3d")
async def fetch_3d(
    req: FetchLiveRequest,
    user: Annotated[FirebaseUser, Depends(get_rate_limited_user)],
):
    del user
    try:
        return await asyncio.wait_for(
            anyio.to_thread.run_sync(_fetch_3d_sync, req.lat, req.lng),
            timeout=45.0,
        )
    except HTTPException:
        raise
    except TimeoutError as exc:
        logging.warning("3D elevation fetch timed out")
        raise HTTPException(
            status_code=status.HTTP_504_GATEWAY_TIMEOUT,
            detail="3D elevation fetch timed out",
        ) from exc
    except Exception:
        logging.exception("3D Fetch failed")
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="3D elevation service unavailable",
        )


@app.get("/")
def root():
    return {
        "status": "healthy",
        "service": "AETHER-SAR Local API",
        "docs": "/docs" if settings.enable_api_docs else None,
        "health": "/api/health",
    }


@app.get("/api/health")
def health_check():
    return {"status": "healthy"}


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(app, host=settings.host, port=settings.port)
