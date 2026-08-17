"""Prediction API endpoints."""

from __future__ import annotations

from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, HttpUrl

from app.auth.firebase_auth import FirebaseUser, get_current_user
from app.services.firebase_service import get_user_predictions, log_prediction, log_system_event
from app.services.inference_service import run_inference

router = APIRouter(prefix="/api", tags=["predict"])


class PredictRequest(BaseModel):
    sar_url: HttpUrl
    optical_url: HttpUrl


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
