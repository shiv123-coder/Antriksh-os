"""Firebase JWT validation middleware."""

from __future__ import annotations

from typing import Annotated

import firebase_admin
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from firebase_admin import auth, credentials

from app.config import get_settings

_bearer = HTTPBearer(auto_error=False)
_firebase_initialized = False


def _ensure_firebase() -> None:
    global _firebase_initialized
    if _firebase_initialized:
        return
    settings = get_settings()
    if not firebase_admin._apps:
        import os
        if settings.firebase_credentials_json:
            import json
            cred_dict = json.loads(settings.firebase_credentials_json)
            cred = credentials.Certificate(cred_dict)
        else:
            cred_path = settings.firebase_credentials_path
            if not os.path.exists(cred_path) and os.path.exists(f"/etc/secrets/{os.path.basename(cred_path)}"):
                cred_path = f"/etc/secrets/{os.path.basename(cred_path)}"
            cred = credentials.Certificate(cred_path)
        firebase_admin.initialize_app(cred)
    _firebase_initialized = True


class FirebaseUser:
    def __init__(self, uid: str, email: str | None, is_admin: bool) -> None:
        self.uid = uid
        self.email = email
        self.is_admin = is_admin


async def get_current_user(
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(_bearer)],
) -> FirebaseUser:
    if credentials is None or credentials.scheme.lower() != "bearer":
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Missing or invalid authorization header",
        )

    _ensure_firebase()
    try:
        decoded = auth.verify_id_token(credentials.credentials)
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=f"Invalid Firebase token: {exc}",
        ) from exc

    uid = decoded["uid"]
    email = decoded.get("email")
    is_admin = bool(decoded.get("admin", False))

    try:
        user_record = auth.get_user(uid)
        is_admin = is_admin or (
            user_record.custom_claims.get("admin", False) if user_record.custom_claims else False
        )
    except Exception:
        pass

    return FirebaseUser(uid=uid, email=email, is_admin=is_admin)


async def require_admin(user: Annotated[FirebaseUser, Depends(get_current_user)]) -> FirebaseUser:
    if not user.is_admin:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Admin privileges required",
        )
    return user
