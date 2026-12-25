"""Shared SSRF protection, safe image decoding, and rate limiting helpers."""

from __future__ import annotations

import asyncio
import base64
import binascii
import io
import ipaddress
import re
import socket
import threading
import time
from collections import OrderedDict, deque
from urllib.parse import urljoin, urlparse

import httpx
from fastapi import HTTPException, status
from PIL import Image, UnidentifiedImageError

Image.MAX_IMAGE_PIXELS = 4096 * 4096

_SAFE_DATA_IMAGE_RE = re.compile(
    r"^data:image/(png|jpeg|jpg|webp);base64,([A-Za-z0-9+/=\s]+)$",
    re.IGNORECASE,
)
_ALLOWED_IMAGE_TYPES = {"image/png", "image/jpeg", "image/jpg", "image/webp", "image/tiff"}
_MAX_REDIRECTS = 3


def _is_public_ip(ip_str: str) -> bool:
    try:
        ip_obj = ipaddress.ip_address(ip_str)
    except ValueError:
        return False
    return (
        ip_obj.is_global
        and not ip_obj.is_private
        and not ip_obj.is_loopback
        and not ip_obj.is_link_local
        and not ip_obj.is_multicast
        and not ip_obj.is_reserved
        and not ip_obj.is_unspecified
    )


async def validate_public_https_url(url: str) -> str:
    """Ensure URL is HTTPS, has no embedded credentials, and resolves only to global IPs."""
    cleaned = url.strip()
    parsed = urlparse(cleaned)
    if parsed.scheme.lower() != "https" or not parsed.hostname:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Only public HTTPS image URLs are allowed",
        )
    if parsed.username or parsed.password:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="URL credentials are not permitted",
        )
    if parsed.port not in (None, 443):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Non-standard URL ports are not permitted",
        )

    loop = asyncio.get_running_loop()
    try:
        addr_info = await loop.getaddrinfo(parsed.hostname, 443, type=socket.SOCK_STREAM)
    except socket.gaierror as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Image host could not be resolved",
        ) from exc

    resolved_ips = {info[4][0] for info in addr_info if info[4]}
    if not resolved_ips or any(not _is_public_ip(ip) for ip in resolved_ips):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Target image host resolves to a restricted network address",
        )
    return cleaned


def decode_safe_data_image(data_url: str, max_bytes: int) -> bytes:
    """Decode and size-check a raster base64 data URI (PNG/JPEG/WebP only)."""
    match = _SAFE_DATA_IMAGE_RE.match(data_url.strip())
    if not match:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Unsupported data image format",
        )
    raw_b64 = re.sub(r"\s+", "", match.group(2))
    if len(raw_b64) > (max_bytes * 4) // 3 + 16:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail="Image payload exceeds maximum allowed size",
        )
    try:
        decoded = base64.b64decode(raw_b64, validate=True)
    except binascii.Error as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Malformed base64 image data",
        ) from exc

    if not decoded or len(decoded) > max_bytes:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail="Image payload exceeds maximum allowed size",
        )
    return decoded


def open_safe_rgb_image(image_bytes: bytes) -> Image.Image:
    """Open raster image bytes safely with decompression-bomb and format guards."""
    try:
        with Image.open(io.BytesIO(image_bytes)) as img:
            return img.convert("RGB")
    except (Image.DecompressionBombError, UnidentifiedImageError, OSError) as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid or oversized image file",
        ) from exc


async def fetch_safe_image_bytes(
    url: str,
    *,
    max_bytes: int,
    timeout: float = 30.0,
) -> bytes:
    """Fetch a raster image from a safe HTTPS URL (or validated data URI) with SSRF & size guards."""
    if url.strip().lower().startswith("data:"):
        return decode_safe_data_image(url, max_bytes=max_bytes)

    current_url = await validate_public_https_url(url)

    async with httpx.AsyncClient(timeout=timeout, follow_redirects=False) as client:
        for _ in range(_MAX_REDIRECTS + 1):
            async with client.stream("GET", current_url) as resp:
                if resp.status_code in (301, 302, 303, 307, 308):
                    location = resp.headers.get("location")
                    if not location:
                        raise HTTPException(
                            status_code=status.HTTP_400_BAD_REQUEST,
                            detail="Invalid image redirect response",
                        )
                    current_url = await validate_public_https_url(urljoin(current_url, location))
                    continue

                if resp.status_code >= 400:
                    raise HTTPException(
                        status_code=status.HTTP_400_BAD_REQUEST,
                        detail=f"Failed to download image (HTTP {resp.status_code})",
                    )

                content_type = resp.headers.get("content-type", "").split(";", 1)[0].strip().lower()
                if content_type and content_type not in _ALLOWED_IMAGE_TYPES:
                    raise HTTPException(
                        status_code=status.HTTP_400_BAD_REQUEST,
                        detail="Remote resource is not a supported raster image",
                    )

                content_length = resp.headers.get("content-length")
                if content_length and content_length.isdigit() and int(content_length) > max_bytes:
                    raise HTTPException(
                        status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
                        detail="Remote image exceeds maximum allowed size",
                    )

                chunks = bytearray()
                async for chunk in resp.aiter_bytes():
                    chunks.extend(chunk)
                    if len(chunks) > max_bytes:
                        raise HTTPException(
                            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
                            detail="Remote image exceeds maximum allowed size",
                        )
                return bytes(chunks)

    raise HTTPException(
        status_code=status.HTTP_400_BAD_REQUEST,
        detail="Too many redirects while downloading image",
    )


class RateLimiter:
    """Thread-safe bounded sliding-window rate limiter."""

    def __init__(self, max_requests: int, window_seconds: int, max_keys: int = 4096) -> None:
        self.max_requests = max_requests
        self.window_seconds = window_seconds
        self.max_keys = max_keys
        self._hits: OrderedDict[str, deque[float]] = OrderedDict()
        self._lock = threading.Lock()

    def check(self, key: str) -> None:
        now = time.monotonic()
        cutoff = now - self.window_seconds
        with self._lock:
            bucket = self._hits.get(key)
            if bucket is None:
                bucket = deque()
                self._hits[key] = bucket
            else:
                self._hits.move_to_end(key)

            while bucket and bucket[0] <= cutoff:
                bucket.popleft()

            if len(bucket) >= self.max_requests:
                raise HTTPException(
                    status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                    detail="Rate limit exceeded. Please wait and try again.",
                )

            bucket.append(now)
            while len(self._hits) > self.max_keys:
                self._hits.popitem(last=False)
