"""Admin API endpoints."""

from __future__ import annotations

from typing import Annotated

from fastapi import APIRouter, Depends

from app.auth.firebase_auth import FirebaseUser, require_admin
from app.services.firebase_service import (
    get_all_predictions,
    get_analytics_summary,
    get_storage_stats,
    get_system_logs,
)

router = APIRouter(prefix="/api/admin", tags=["admin"])


@router.get("/logs")
async def admin_logs(
    _: Annotated[FirebaseUser, Depends(require_admin)],
    limit: int = 100,
) -> dict:
    return {"logs": get_system_logs(limit=limit)}


@router.get("/predictions")
async def admin_predictions(
    _: Annotated[FirebaseUser, Depends(require_admin)],
    limit: int = 100,
) -> dict:
    return {"predictions": get_all_predictions(limit=limit)}


@router.get("/storage")
async def admin_storage(
    _: Annotated[FirebaseUser, Depends(require_admin)],
) -> dict:
    return get_storage_stats()


@router.get("/analytics")
async def admin_analytics(
    _: Annotated[FirebaseUser, Depends(require_admin)],
) -> dict:
    return get_analytics_summary()
