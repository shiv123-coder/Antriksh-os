"""Firebase JWT validation middleware."""

from __future__ import annotations

import json
import logging
import os
import threading
from typing import Annotated

import anyio
import firebase_admin
import google.auth.transport.requests
import google.oauth2.id_token
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from firebase_admin import auth, credentials

from app.config import get_settings

_bearer = HTTPBearer(auto_error=False)
_firebase_lock = threading.Lock()
_firebase_initialized = False
_has_admin_credentials = False
_google_request = google.auth.transport.requests.Request()


def _ensure_firebase() -> None:
    global _firebase_initialized, _has_admin_credentials
    if _firebase_initialized:
        return
    with _firebase_lock:
        if _firebase_initialized:
            return
        settings = get_settings()
        if not firebase_admin._apps:
            if settings.firebase_credentials_json:
                cred_dict = json.loads(settings.firebase_credentials_json)
                cred = credentials.Certificate(cred_dict)
                firebase_admin.initialize_app(cred)
                _has_admin_credentials = True
            else:
                cred_path = settings.firebase_credentials_path
                if not os.path.exists(cred_path):
                    secret_path = f"/etc/secrets/{os.path.basename(cred_path)}"
                    if os.path.exists(secret_path):
                        cred_path = secret_path
                if os.path.exists(cred_path):
                    cred = credentials.Certificate(cred_path)
                    firebase_admin.initialize_app(cred)
                    _has_admin_credentials = True
                else:
                    # Verify Firebase ID tokens via Google's public x509 certs when no service account is attached.
                    _has_admin_credentials = False
        else:
            _has_admin_credentials = True
        _firebase_initialized = True


class FirebaseUser:
    def __init__(self, uid: str, email: str | None, is_admin: bool) -> None:
        self.uid = uid
        self.email = email
        self.is_admin = is_admin


def verify_raw_token(token: str) -> FirebaseUser:
    """Synchronously verify a Firebase ID token string."""
    settings = get_settings()
    cleaned = token.strip()
    if cleaned.lower().startswith("bearer "):
        cleaned = cleaned[7:].strip()

    if not cleaned:
        if settings.allow_dev_auth_bypass:
            return FirebaseUser(uid="dev_local_user", email="developer@antriksh.os", is_admin=False)
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Missing or invalid authorization header",
        )

    _ensure_firebase()
    try:
        if _has_admin_credentials:
            decoded = auth.verify_id_token(cleaned)
            uid = decoded["uid"]
        else:
            decoded = google.oauth2.id_token.verify_firebase_token(
                cleaned,
                _google_request,
                audience=settings.firebase_project_id,
            )
            uid = decoded.get("user_id") or decoded.get("sub")
            if not uid:
                raise ValueError("Missing subject claim in token")
    except Exception as exc:
        logging.warning("Firebase ID token verification failed: %s", exc)
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired authentication token",
        ) from exc

    email = decoded.get("email")
    is_admin = bool(decoded.get("admin", False))
    return FirebaseUser(uid=uid, email=email, is_admin=is_admin)


async def get_current_user(
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(_bearer)],
) -> FirebaseUser:
    settings = get_settings()
    if credentials is None or credentials.scheme.lower() != "bearer":
        if settings.allow_dev_auth_bypass:
            return FirebaseUser(uid="dev_local_user", email="developer@antriksh.os", is_admin=False)
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Missing or invalid authorization header",
        )

    return await anyio.to_thread.run_sync(verify_raw_token, credentials.credentials)


async def require_admin(user: Annotated[FirebaseUser, Depends(get_current_user)]) -> FirebaseUser:
    if not user.is_admin:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Admin privileges required",
        )
    return user
