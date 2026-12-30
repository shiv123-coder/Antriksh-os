import asyncio
from datetime import date, datetime, timezone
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
    radius_m: int = Field(default=5000, ge=800, le=10000)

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
    radius_m: int = 5000,
) -> tuple[str, str, str, str, str | None, str | None, str | None]:
    import ee

    ensure_gee()
    point = ee.Geometry.Point([lng, lat])
    region = point.buffer(radius_m).bounds()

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
        def _pick_locally_cloudiest_s2():
            base = ee.ImageCollection("COPERNICUS/S2_SR_HARMONIZED").filterBounds(point)
            win = base.filterDate(date_start, date_end)
            cand = win.filter(ee.Filter.gte("CLOUDY_PIXEL_PERCENTAGE", 25)).filter(
                ee.Filter.lte("CLOUDY_PIXEL_PERCENTAGE", 92)
            )
            pool = cand if cand.limit(1).size().getInfo() > 0 else win
            if pool.limit(1).size().getInfo() == 0:
                pool = base.filterDate("2020-01-01", date_end).sort("system:time_start", False)
                if pool.limit(1).size().getInfo() == 0:
                    return None

            def _score_local(img):
                mean_cld = (
                    img.select("MSK_CLDPRB")
                    .reduceRegion(reducer=ee.Reducer.mean(), geometry=region, scale=60, bestEffort=True)
                    .get("MSK_CLDPRB")
                )
                cld = ee.Number(ee.Algorithms.If(mean_cld, mean_cld, -1))
                # Prefer 20%-78% broken clouds (visible clouds + ground) over clear decoys and 100% solid whiteouts.
                fit = ee.Algorithms.If(
                    cld.lt(0),
                    -1,
                    ee.Algorithms.If(
                        cld.lt(20),
                        cld,
                        ee.Algorithms.If(
                            cld.lte(78),
                            ee.Number(100).subtract(cld.subtract(55).abs()),
                            ee.Number(60).subtract(cld.subtract(78).multiply(0.8)),
                        ),
                    ),
                )
                return img.set("_cloud_fit", fit)

            # Evaluate recent/candidate passes and resolve winning asset ID so thumb URLs stay lightweight.
            best = (
                pool.sort("system:time_start", False)
                .limit(12)
                .map(_score_local)
                .select(s2_bands)
                .sort("_cloud_fit", False)
                .first()
            )
            try:
                picked_id = best.get("system:id").getInfo()
                return ee.Image(picked_id) if picked_id else best
            except Exception:
                return best

        s2 = _pick_locally_cloudiest_s2()
    else:
        s2 = pick_image(
            "COPERNICUS/S2_SR_HARMONIZED",
            [ee.Filter.lt("CLOUDY_PIXEL_PERCENTAGE", 15)],
            s2_bands,
            "system:time_start",
            False,
        ) or pick_image(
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

    from concurrent.futures import ThreadPoolExecutor

    thumb_params = {"dimensions": "512x512", "region": region, "crs": "EPSG:3857", "format": "png"}
    mask_params = {"dimensions": "384x384", "region": region, "crs": "EPSG:3857", "format": "png"}

    scl = s2.select("SCL")
    cloud_prob = (
        s2.select("MSK_CLDPRB")
        .divide(100.0)
        .max(scl.eq(8).Or(scl.eq(9)).Or(scl.eq(10)).toFloat().multiply(0.85))
        .max(scl.eq(3).toFloat().multiply(0.65))
    )

    def fetch_clear_prior_url() -> str | None:
        try:
            from datetime import timedelta

            end_d = date.fromisoformat(date_end)
            prior_start = (end_d - timedelta(days=240)).isoformat()
            seasonal_start = (end_d - timedelta(days=540)).isoformat()
            m_start = ((end_d.month - 3) % 12) + 1
            m_end = ((end_d.month + 1) % 12) + 1

            def mask_s2_clouds(img):
                img_scl = img.select("SCL")
                clear = img.select("MSK_CLDPRB").lt(15).And(img_scl.neq(3)).And(img_scl.lt(8))
                return img.select(["B4", "B3", "B2"]).updateMask(clear)

            vis_cfg = {"bands": ["B4", "B3", "B2"], "min": 200, "max": 2350, "gamma": 1.18}

            seasonal_col = (
                ee.ImageCollection("COPERNICUS/S2_SR_HARMONIZED")
                .filterBounds(point)
                .filterDate(seasonal_start, date_end)
                .filter(ee.Filter.calendarRange(m_start, m_end, "month"))
                .filter(ee.Filter.lt("CLOUDY_PIXEL_PERCENTAGE", 45))
                .sort("CLOUDY_PIXEL_PERCENTAGE", True)
                .limit(6)
                .map(mask_s2_clouds)
            )
            if seasonal_col.limit(1).size().getInfo() > 0:
                return seasonal_col.median().visualize(**vis_cfg).getThumbURL(thumb_params)

            base_prior = (
                ee.ImageCollection("COPERNICUS/S2_SR_HARMONIZED")
                .filterBounds(point)
                .filterDate(prior_start, date_end)
            )
            crisp_col = base_prior.filter(ee.Filter.lt("CLOUDY_PIXEL_PERCENTAGE", 10)).sort(
                "system:time_start", False
            )
            if crisp_col.limit(1).size().getInfo() > 0:
                return crisp_col.first().select(["B4", "B3", "B2"]).visualize(**vis_cfg).getThumbURL(thumb_params)
            limited_col = (
                base_prior.filter(ee.Filter.lt("CLOUDY_PIXEL_PERCENTAGE", 45))
                .sort("CLOUDY_PIXEL_PERCENTAGE", True)
                .limit(3)
                .map(mask_s2_clouds)
            )
            if limited_col.limit(1).size().getInfo() > 0:
                return limited_col.median().visualize(**vis_cfg).getThumbURL(thumb_params)
        except Exception:
            logging.warning("Seasonal clear-sky prior unavailable", exc_info=True)
        return None

    def _safe_img_date(img) -> str | None:
        try:
            return str(img.date().format("yyyy-MM-dd").getInfo())
        except Exception:
            return None

    sar_vis = s1.visualize(bands=["VV"], min=-20, max=0, palette=["000000", "ffffff"])
    sar2_vis = s1_dual.visualize(bands=["VV", "VH"], min=-25, max=0) if s1_dual is not None else None
    opt_model_vis = s2.visualize(bands=["B4", "B3", "B2"], min=200, max=2350, gamma=1.18)
    try:
        # Keep clear surface <= 2300 at calibrated colors while compressing thick clouds (2300..9000) so dense overcast stays textured.
        rgb = s2.select(["B4", "B3", "B2"])
        cloud_hi = rgb.visualize(bands=["B4", "B3", "B2"], min=-24000, max=9000)
        cloud_blend = rgb.reduce(ee.Reducer.mean()).subtract(2300).divide(2200).clamp(0, 1)
        opt_ui_vis = opt_model_vis.blend(cloud_hi.updateMask(cloud_blend))
    except Exception:
        opt_ui_vis = opt_model_vis
    cld_vis = cloud_prob.visualize(min=0, max=1, palette=["000000", "ffffff"])

    with ThreadPoolExecutor(max_workers=8) as pool:
        f_sar = pool.submit(sar_vis.getThumbURL, thumb_params)
        f_sar2 = pool.submit(sar2_vis.getThumbURL, thumb_params) if sar2_vis is not None else None
        f_opt = pool.submit(opt_ui_vis.getThumbURL, thumb_params)
        f_opt_model = (
            pool.submit(opt_model_vis.getThumbURL, thumb_params) if opt_ui_vis is not opt_model_vis else None
        )
        f_cld = pool.submit(cld_vis.getThumbURL, mask_params)
        f_clr = pool.submit(fetch_clear_prior_url)
        f_s1_date = pool.submit(_safe_img_date, s1)
        f_s2_date = pool.submit(_safe_img_date, s2)

        sar_url = f_sar.result()
        sar_model_url = f_sar2.result() if f_sar2 is not None else sar_url
        optical_url = f_opt.result()
        optical_model_url = f_opt_model.result() if f_opt_model is not None else optical_url
        cloud_mask_url = f_cld.result()
        clear_prior_url = f_clr.result()
        s1_date = f_s1_date.result()
        s2_date = f_s2_date.result()

    return sar_url, sar_model_url, optical_url, cloud_mask_url, clear_prior_url, s1_date, s2_date, optical_model_url


def _fetch_alpha_earth_insights(ee, point, region, radius_m: int) -> dict | None:
    """Compute AlphaEarth 64-D semantic fingerprint and multi-year cosine shift."""
    try:
        ae_col = (
            ee.ImageCollection("GOOGLE/SATELLITE_EMBEDDING/V1/ANNUAL")
            .filterBounds(point)
            .sort("system:time_start", False)
        )
        timestamps = ae_col.aggregate_array("system:time_start").getInfo() or []
        if not timestamps:
            return None

        years = [datetime.fromtimestamp(t / 1000.0, timezone.utc).year for t in timestamps]
        imgs = ae_col.toList(len(years))
        latest_im = ee.Image(imgs.get(0))

        stat_scale = 15 if radius_m <= 2000 else 40
        p = latest_im.select(["A00", "A01", "A02"]).reduceRegion(
            ee.Reducer.percentile([2, 98]),
            region,
            scale=stat_scale,
            maxPixels=1e8,
        ).getInfo() or {}

        mins = [p.get("A00_p2", -0.25), p.get("A01_p2", -0.25), p.get("A02_p2", -0.25)]
        maxs = [p.get("A00_p98", 0.25), p.get("A01_p98", 0.25), p.get("A02_p98", 0.25)]
        for i in range(3):
            if maxs[i] is None or mins[i] is None or maxs[i] <= mins[i]:
                mins[i], maxs[i] = -0.25, 0.25

        embedding_url = latest_im.select(["A00", "A01", "A02"]).visualize(
            min=mins, max=maxs
        ).getThumbURL(
            {"dimensions": "384x384", "region": region, "crs": "EPSG:3857", "format": "png"}
        )

        change_url = None
        baseline_year = years[0]
        changed_pct = 0.0
        mean_shift = 0.0

        if len(years) >= 2:
            base_idx = min(4, len(years) - 1)
            baseline_year = years[base_idx]
            base_im = ee.Image(imgs.get(base_idx))
            cosine_sim = latest_im.multiply(base_im).reduce(ee.Reducer.sum())
            chg = ee.Image(1).subtract(cosine_sim).multiply(0.5).rename("chg")
            hotspot = chg.gt(0.022).rename("hotspot")
            chg_stats = chg.addBands(hotspot).reduceRegion(
                ee.Reducer.mean(),
                region,
                scale=stat_scale,
                maxPixels=1e8,
            ).getInfo() or {}
            changed_pct = round(float(chg_stats.get("hotspot") or 0.0) * 100.0, 1)
            mean_shift = round(float(chg_stats.get("chg") or 0.0), 4)
            change_url = chg.visualize(
                min=0.008,
                max=0.045,
                palette=["0f172a", "0284c7", "facc15", "ef4444"],
            ).getThumbURL(
                {"dimensions": "384x384", "region": region, "crs": "EPSG:3857", "format": "png"}
            )

        return {
            "latest_year": years[0],
            "baseline_year": baseline_year,
            "embedding_url": embedding_url,
            "change_url": change_url,
            "changed_pct": changed_pct,
            "mean_shift": mean_shift,
        }
    except Exception:
        logging.warning("AlphaEarth analysis unavailable for coordinates", exc_info=True)
        return None


def _analyze_land_sync(lat: float, lng: float, date_end: str, radius_m: int = 5000) -> dict:
    import ee

    ensure_gee()
    point = ee.Geometry.Point([lng, lat])
    region = point.buffer(radius_m).bounds()

    base_col = (
        ee.ImageCollection("COPERNICUS/S2_SR_HARMONIZED")
        .filterBounds(region)
        .filterDate("2023-01-01", date_end)
        .sort("CLOUDY_PIXEL_PERCENTAGE")
    )
    clear_col = base_col.filter(ee.Filter.lt("CLOUDY_PIXEL_PERCENTAGE", 5))
    image = clear_col.first() if clear_col.limit(1).size().getInfo() else None
    if image is None:
        fallback_col = base_col.filter(ee.Filter.lt("CLOUDY_PIXEL_PERCENTAGE", 35))
        if not fallback_col.limit(1).size().getInfo():
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="No usable optical scene available for land analysis",
            )
        image = fallback_col.first()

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

    stats = (
        classified.reduceRegion(
            reducer=ee.Reducer.frequencyHistogram(),
            geometry=region,
            scale=10 if radius_m <= 2000 else 30,
            maxPixels=1e9,
        ).getInfo()
        or {}
    )

    seg_vis = classified.updateMask(classified.neq(0)).visualize(
        min=1,
        max=4,
        palette=["0000FF", "00FF00", "FFFF00", "FF0000"],
    )
    segmentation_url = seg_vis.getThumbURL(
        {"dimensions": "512x512", "region": region, "crs": "EPSG:3857", "format": "png"}
    )
    alpha_earth = _fetch_alpha_earth_insights(ee, point, region, radius_m)

    counts = stats.get("class") or {}
    water_px = counts.get("1", 0)
    veg_px = counts.get("2", 0)
    farm_px = counts.get("3", 0)
    urban_px = counts.get("4", 0)

    total = water_px + veg_px + farm_px + urban_px
    if total == 0:
        return {
            "farmland": 0,
            "urban": 0,
            "water": 0,
            "vegetation": 0,
            "segmentation_url": None,
            "alpha_earth": alpha_earth,
        }

    return {
        "farmland": round((farm_px / total) * 100),
        "urban": round((urban_px / total) * 100),
        "water": round((water_px / total) * 100),
        "vegetation": round((veg_px / total) * 100),
        "segmentation_url": segmentation_url,
        "alpha_earth": alpha_earth,
    }


def _fetch_3d_sync(lat: float, lng: float, radius_m: int = 5000) -> dict:
    import ee

    ensure_gee()
    point = ee.Geometry.Point([lng, lat])
    region = point.buffer(radius_m).bounds()

    dem = ee.Image("NASA/NASADEM_HGT/001").select("elevation")
    stats = (
        dem.reduceRegion(
            reducer=ee.Reducer.minMax(),
            geometry=region,
            scale=30,
            maxPixels=1e9,
        ).getInfo()
        or {}
    )

    min_elev = stats.get("elevation_min")
    max_elev = stats.get("elevation_max")

    if min_elev is None or max_elev is None:
        # NASADEM covers 56S-60N; fall back to global Copernicus GLO-30 DEM outside it.
        dem = ee.ImageCollection("COPERNICUS/DEM/GLO30_2024_1").filterBounds(region).select("DEM").mosaic()
        glo_stats = (
            dem.reduceRegion(
                reducer=ee.Reducer.minMax(),
                geometry=region,
                scale=30,
                maxPixels=1e9,
            ).getInfo()
            or {}
        )
        min_elev = glo_stats.get("DEM_min")
        max_elev = glo_stats.get("DEM_max")

    if min_elev is None or max_elev is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Terrain elevation data unavailable for this region",
        )

    vis_max = max_elev if max_elev > min_elev else min_elev + 1
    heightmap_url = dem.visualize(
        min=min_elev,
        max=vis_max,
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
                timeout=75.0,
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
        scene_tuple = await asyncio.wait_for(
            anyio.to_thread.run_sync(
                _fetch_live_scenes_sync,
                req.lat,
                req.lng,
                req.date_start.isoformat(),
                req.date_end.isoformat(),
                req.prefer_cloudy,
                req.radius_m,
            ),
            timeout=60.0,
        )
        sar_url, sar_model_url, optical_url, cloud_mask_url = scene_tuple[:4]
        clear_prior_url = scene_tuple[4] if len(scene_tuple) > 4 else None
        sar_date = scene_tuple[5] if len(scene_tuple) > 5 else None
        optical_date = scene_tuple[6] if len(scene_tuple) > 6 else None
        optical_model_url = scene_tuple[7] if len(scene_tuple) > 7 else optical_url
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
                    optical_url=optical_model_url,
                    user_id=user.uid,
                    clear_url=clear_prior_url,
                    sar_model_url=sar_model_url,
                    cloud_mask_url=cloud_mask_url,
                ),
                timeout=75.0,
            )
        return {
            "prediction_id": result["run_id"],
            "cloud_free_url": result["cloud_free_url"],
            "uncertainty_url": result["uncertainty_url"],
            "run_id": result["run_id"],
            "mode": result["mode"] + " (live fetch)",
            "sar_url": sar_url,
            "optical_url": optical_url,
            "sar_date": sar_date,
            "optical_date": optical_date,
            "lat": req.lat,
            "lng": req.lng,
            "buffer_km": round(req.radius_m / 1000.0, 2),
            "radius_m": req.radius_m,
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
                req.radius_m,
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
            anyio.to_thread.run_sync(_fetch_3d_sync, req.lat, req.lng, req.radius_m),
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
