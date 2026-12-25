"""Firebase Firestore and Cloud Storage operations."""

from __future__ import annotations

import base64
import io
import logging
import os
import uuid
from datetime import datetime, timezone
from typing import Any

import numpy as np
from firebase_admin import firestore, storage
from PIL import Image

from app.auth.firebase_auth import _ensure_firebase
from app.config import get_settings
from app.utils.security import fetch_safe_image_bytes, open_safe_rgb_image


def _db():
    _ensure_firebase()
    return firestore.client()


def _bucket():
    _ensure_firebase()
    return storage.bucket()


async def download_image(url: str) -> np.ndarray:
    settings = get_settings()
    image_bytes = await fetch_safe_image_bytes(url, max_bytes=settings.max_image_bytes)
    image = open_safe_rgb_image(image_bytes)
    arr = np.array(image, dtype=np.float32) / 255.0
    return arr


def upload_image_array(arr: np.ndarray, path_prefix: str, filename: str) -> str:
    if arr.ndim == 2:
        arr = np.clip(arr, 0, 1)
        img = Image.fromarray((arr * 255).astype(np.uint8), mode="L")
    else:
        arr = np.clip(arr, 0, 1)
        img = Image.fromarray((arr * 255).astype(np.uint8), mode="RGB")

    buffer = io.BytesIO()
    img.save(buffer, format="PNG")
    png_bytes = buffer.getvalue()

    raw_cloudinary_url = get_settings().cloudinary_url or os.environ.get("CLOUDINARY_URL", "")
    cloudinary_url = raw_cloudinary_url.strip().strip('"').strip("'")
    if cloudinary_url.startswith("cloudinary://"):
        try:
            import cloudinary
            import cloudinary.uploader

            cloudinary.config(cloudinary_url=cloudinary_url)
            response = cloudinary.uploader.upload(
                png_bytes,
                folder=path_prefix,
                public_id=filename.replace(".png", ""),
                resource_type="image",
                format="png",
            )
            if response and response.get("secure_url"):
                return response["secure_url"]
        except Exception as exc:
            logging.warning("Cloudinary upload failed, falling back to inline PNG: %s", exc)

    return "data:image/png;base64," + base64.b64encode(png_bytes).decode("ascii")


def log_prediction(record: dict[str, Any]) -> str:
    doc_id = str(uuid.uuid4())
    record["created_at"] = datetime.now(timezone.utc).isoformat()
    _db().collection("predictions").document(doc_id).set(record)
    return doc_id


def log_system_event(level: str, message: str, metadata: dict[str, Any] | None = None) -> None:
    _db().collection("system_logs").add(
        {
            "level": level,
            "message": message,
            "metadata": metadata or {},
            "timestamp": datetime.now(timezone.utc).isoformat(),
        }
    )


def get_user_predictions(user_id: str, limit: int = 20) -> list[dict[str, Any]]:
    docs = (
        _db()
        .collection("predictions")
        .where("user_id", "==", user_id)
        .order_by("created_at", direction=firestore.Query.DESCENDING)
        .limit(limit)
        .stream()
    )
    return [{"id": doc.id, **doc.to_dict()} for doc in docs]


def get_all_predictions(limit: int = 100) -> list[dict[str, Any]]:
    docs = (
        _db()
        .collection("predictions")
        .order_by("created_at", direction=firestore.Query.DESCENDING)
        .limit(limit)
        .stream()
    )
    return [{"id": doc.id, **doc.to_dict()} for doc in docs]


def get_system_logs(limit: int = 100) -> list[dict[str, Any]]:
    docs = (
        _db()
        .collection("system_logs")
        .order_by("timestamp", direction=firestore.Query.DESCENDING)
        .limit(limit)
        .stream()
    )
    return [{"id": doc.id, **doc.to_dict()} for doc in docs]


def get_storage_stats() -> dict[str, Any]:
    bucket = _bucket()
    total_bytes = 0
    file_count = 0
    for blob in bucket.list_blobs(prefix="aether-sar/"):
        total_bytes += blob.size or 0
        file_count += 1
    return {
        "total_bytes": total_bytes,
        "total_mb": round(total_bytes / (1024 * 1024), 2),
        "file_count": file_count,
    }


def get_analytics_summary() -> dict[str, Any]:
    predictions = list(_db().collection("predictions").stream())
    total = len(predictions)
    success = sum(1 for p in predictions if p.to_dict().get("status") == "completed")
    users = {p.to_dict().get("user_id") for p in predictions}
    return {
        "total_predictions": total,
        "successful_predictions": success,
        "unique_users": len(users),
        "success_rate": round(success / total * 100, 1) if total else 0,
    }
