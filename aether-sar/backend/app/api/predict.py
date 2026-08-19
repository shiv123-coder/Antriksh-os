"""Prediction API endpoints."""

from __future__ import annotations

from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, UploadFile, File
from pydantic import BaseModel, HttpUrl

from app.auth.firebase_auth import FirebaseUser, get_current_user
from app.services.firebase_service import get_user_predictions, log_prediction, log_system_event
from app.services.inference_service import run_inference

router = APIRouter(prefix="/api", tags=["predict"])


class PredictRequest(BaseModel):
    sar_url: HttpUrl
    optical_url: HttpUrl


class FetchLiveRequest(BaseModel):
    lat: float
    lng: float
    date_start: str
    date_end: str


class PredictResponse(BaseModel):
    prediction_id: str
    cloud_free_url: str
    uncertainty_url: str
    run_id: str
    mode: str


@router.post("/predict", response_model=PredictResponse)
async def predict(
    body: PredictRequest,
    user: Annotated[FirebaseUser, Depends(get_current_user)],
) -> PredictResponse:
    log_system_event("info", f"Prediction started for user {user.uid}", {"email": user.email})

    try:
        result = await run_inference(
            sar_url=str(body.sar_url),
            optical_url=str(body.optical_url),
            user_id=user.uid,
        )
    except Exception as exc:
        log_system_event("error", f"Prediction failed: {exc}", {"user_id": user.uid})
        raise HTTPException(status_code=500, detail=f"Inference failed: {exc}") from exc

    record = {
        "user_id": user.uid,
        "user_email": user.email,
        "sar_url": str(body.sar_url),
        "optical_url": str(body.optical_url),
        "cloud_free_url": result["cloud_free_url"],
        "uncertainty_url": result["uncertainty_url"],
        "run_id": result["run_id"],
        "mode": result["mode"],
        "status": "completed",
    }
    prediction_id = log_prediction(record)
    log_system_event("info", f"Prediction completed: {prediction_id}", {"user_id": user.uid})

    return PredictResponse(
        prediction_id=prediction_id,
        cloud_free_url=result["cloud_free_url"],
        uncertainty_url=result["uncertainty_url"],
        run_id=result["run_id"],
        mode=result["mode"],
    )


@router.post("/fetch-live", response_model=PredictResponse)
async def fetch_live(
    body: FetchLiveRequest,
    user: Annotated[FirebaseUser, Depends(get_current_user)],
) -> PredictResponse:
    log_system_event("info", f"Live GEE fetch started for user {user.uid} at ({body.lat}, {body.lng})", {"email": user.email})

    import ee
    try:
        point = ee.Geometry.Point([body.lng, body.lat])
        
        # Sentinel-1 SAR
        s1 = ee.ImageCollection('COPERNICUS/S1_GRD') \
            .filterBounds(point) \
            .filterDate(body.date_start, body.date_end) \
            .filter(ee.Filter.listContains('transmitterReceiverPolarisation', 'VV')) \
            .select(['VV', 'VH']) \
            .first()

        # Sentinel-2 Optical
        s2 = ee.ImageCollection('COPERNICUS/S2_SR_HARMONIZED') \
            .filterBounds(point) \
            .filterDate(body.date_start, body.date_end) \
            .filter(ee.Filter.lt('CLOUDY_PIXEL_PERCENTAGE', 100)) \
            .select(['B4', 'B3', 'B2']) \
            .first()

        if not s1 or not s2:
            raise HTTPException(status_code=404, detail="No satellite data found for these coordinates and dates.")

        # Get thumbnail URLs for processing
        sar_url = s1.visualize(min=-25, max=0).getThumbURL({'dimensions': 256, 'region': point.buffer(2000).bounds()})
        optical_url = s2.visualize(min=0, max=3000).getThumbURL({'dimensions': 256, 'region': point.buffer(2000).bounds()})

    except Exception as exc:
        log_system_event("error", f"GEE fetch failed: {exc}", {"user_id": user.uid})
        raise HTTPException(status_code=500, detail=f"Failed to fetch data from Earth Engine: {exc}") from exc

    # Run inference using the fetched URLs
    try:
        result = await run_inference(sar_url=sar_url, optical_url=optical_url, user_id=user.uid)
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Inference failed: {exc}") from exc

    record = {
        "user_id": user.uid,
        "user_email": user.email,
        "sar_url": sar_url,
        "optical_url": optical_url,
        "cloud_free_url": result["cloud_free_url"],
        "uncertainty_url": result["uncertainty_url"],
        "run_id": result["run_id"],
        "mode": result["mode"] + " (live fetch)",
        "status": "completed",
    }
    prediction_id = log_prediction(record)

    return PredictResponse(
        prediction_id=prediction_id,
        cloud_free_url=result["cloud_free_url"],
        uncertainty_url=result["uncertainty_url"],
        run_id=result["run_id"],
        mode=record["mode"],
    )


@router.post("/upload")
async def upload_image(
    file: UploadFile = File(...),
    user: Annotated[FirebaseUser, Depends(get_current_user)] = None,
) -> dict:
    import cloudinary.uploader
    try:
        contents = await file.read()
        response = cloudinary.uploader.upload(
            contents,
            folder=f"aether-sar/uploads/{user.uid if user else 'anonymous'}",
            resource_type="image"
        )
        return {"url": response.get("secure_url")}
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Cloudinary upload failed: {exc}") from exc



@router.get("/history")
async def history(
    user: Annotated[FirebaseUser, Depends(get_current_user)],
    limit: int = 20,
) -> dict:
    items = get_user_predictions(user.uid, limit=limit)
    return {"predictions": items}


@router.get("/health")
async def health() -> dict:
    return {"status": "ok", "module": "AETHER-SAR"}
