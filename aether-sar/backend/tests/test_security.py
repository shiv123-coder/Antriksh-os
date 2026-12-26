"""Security, validation, SSRF, CORS, and reliability regression tests for AETHER-SAR."""

from __future__ import annotations

import base64
import sys
import unittest
from pathlib import Path
from unittest.mock import AsyncMock, patch

BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from fastapi import HTTPException
from fastapi.testclient import TestClient

from app.auth.firebase_auth import FirebaseUser, get_current_user
from app.utils.security import RateLimiter, decode_safe_data_image, fetch_safe_image_bytes
from local_api import app


class SecurityTests(unittest.TestCase):
    def setUp(self) -> None:
        app.dependency_overrides.clear()
        self.client = TestClient(app)

    def tearDown(self) -> None:
        app.dependency_overrides.clear()

    def test_health_and_root_public_with_security_headers(self) -> None:
        res = self.client.get("/api/health")
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.json(), {"status": "healthy"})
        self.assertEqual(res.headers.get("x-content-type-options"), "nosniff")
        self.assertEqual(res.headers.get("x-frame-options"), "DENY")
        self.assertEqual(res.headers.get("cache-control"), "no-store")

        root = self.client.get("/")
        self.assertEqual(root.status_code, 200)

    def test_protected_endpoints_reject_unauthenticated_requests(self) -> None:
        endpoints = [
            ("/api/predict", {"sar_url": "https://example.com/a.png", "optical_url": "https://example.com/b.png"}),
            ("/api/fetch_live", {"lat": 18.5, "lng": 73.8, "date_start": "2026-01-01", "date_end": "2026-01-31"}),
            ("/api/analyze_land", {"lat": 18.5, "lng": 73.8, "date_start": "2026-01-01", "date_end": "2026-01-31"}),
            ("/api/fetch_3d", {"lat": 18.5, "lng": 73.8, "date_start": "2026-01-01", "date_end": "2026-01-31"}),
            ("/api/enhance", {"image_url": "https://example.com/a.png"}),
        ]
        for path, payload in endpoints:
            res = self.client.post(path, json=payload)
            self.assertEqual(res.status_code, 401, msg=f"{path} did not return 401")

    def test_cors_allows_trusted_origin_and_blocks_untrusted(self) -> None:
        from app.config import get_settings

        trusted_origin = get_settings().cors_origin_list[0]
        allowed = self.client.options(
            "/api/health",
            headers={
                "Origin": trusted_origin,
                "Access-Control-Request-Method": "GET",
            },
        )
        self.assertEqual(allowed.headers.get("access-control-allow-origin"), trusted_origin)

        blocked = self.client.options(
            "/api/health",
            headers={
                "Origin": "https://evil.example",
                "Access-Control-Request-Method": "GET",
            },
        )
        self.assertIsNone(blocked.headers.get("access-control-allow-origin"))

    def test_coordinate_and_date_bounds_validation(self) -> None:
        app.dependency_overrides[get_current_user] = lambda: FirebaseUser("uid-1", "a@example.com", False)
        invalid_payloads = [
            {"lat": 95.0, "lng": 73.8, "date_start": "2026-01-01", "date_end": "2026-01-31"},
            {"lat": 18.5, "lng": -190.0, "date_start": "2026-01-01", "date_end": "2026-01-31"},
            {"lat": 18.5, "lng": 73.8, "date_start": "2026-02-10", "date_end": "2026-01-31"},
            {"lat": 18.5, "lng": 73.8, "date_start": "2010-01-01", "date_end": "2026-01-31"},
            {"lat": 18.5, "lng": 73.8, "date_start": "2026-01-01", "date_end": "2026-01-31", "radius_m": 400},
            {"lat": 18.5, "lng": 73.8, "date_start": "2026-01-01", "date_end": "2026-01-31", "radius_m": 25000},
        ]
        for payload in invalid_payloads:
            res = self.client.post("/api/fetch_live", json=payload)
            self.assertEqual(res.status_code, 422, msg=f"Payload should fail validation: {payload}")

    def test_ssrf_urls_and_svg_data_uris_rejected(self) -> None:
        app.dependency_overrides[get_current_user] = lambda: FirebaseUser("uid-1", "a@example.com", False)
        bad_urls = [
            "http://example.com/image.png",
            "https://127.0.0.1/secret.png",
            "https://169.254.169.254/latest/meta-data/",
            "https://10.0.0.1/internal.png",
            "https://user:pass@example.com/image.png",
            "https://example.com:8443/image.png",
            "file:///etc/passwd",
            "data:image/svg+xml;base64," + base64.b64encode(b"<svg/>").decode(),
        ]
        for bad in bad_urls:
            res = self.client.post("/api/enhance", json={"image_url": bad})
            self.assertEqual(res.status_code, 400, msg=f"SSRF URL was not rejected: {bad}")

    def test_oversized_data_image_rejected(self) -> None:
        tiny_limit = 16
        oversized = "data:image/png;base64," + base64.b64encode(b"A" * 32).decode()
        with self.assertRaises(HTTPException) as ctx:
            decode_safe_data_image(oversized, max_bytes=tiny_limit)
        self.assertEqual(ctx.exception.status_code, 413)

    def test_oversized_content_length_rejected_by_middleware(self) -> None:
        res = self.client.post(
            "/api/health",
            headers={"Content-Length": str(100 * 1024 * 1024)},
        )
        self.assertEqual(res.status_code, 413)

    def test_rate_limiter_enforces_window(self) -> None:
        limiter = RateLimiter(max_requests=2, window_seconds=60)
        limiter.check("user-1")
        limiter.check("user-1")
        with self.assertRaises(HTTPException) as ctx:
            limiter.check("user-1")
        self.assertEqual(ctx.exception.status_code, 429)

    def test_analyze_land_does_not_fabricate_on_backend_error(self) -> None:
        app.dependency_overrides[get_current_user] = lambda: FirebaseUser("uid-1", "a@example.com", False)
        with patch("local_api._analyze_land_sync", side_effect=RuntimeError("boom")):
            res = self.client.post(
                "/api/analyze_land",
                json={"lat": 18.52, "lng": 73.85, "date_start": "2026-01-01", "date_end": "2026-01-31"},
            )
            self.assertEqual(res.status_code, 502)
            self.assertNotIn("boom", res.text)
            self.assertNotIn("farmland", res.text)

    def test_fetch_safe_image_bytes_validates_png_data_uri(self) -> None:
        import asyncio
        png_data = b"\x89PNG\r\n\x1a\n" + b"\x00" * 16
        uri = "data:image/png;base64," + base64.b64encode(png_data).decode()
        out = asyncio.run(fetch_safe_image_bytes(uri, max_bytes=1024))
        self.assertEqual(out, png_data)

    def test_verify_raw_token_public_cert_fallback_rejects_bad_and_accepts_verified(self) -> None:
        import app.auth.firebase_auth as fa

        with patch.object(fa, "_ensure_firebase"), patch.object(fa, "_has_admin_credentials", False):
            with self.assertRaises(HTTPException) as ctx:
                fa.verify_raw_token("Bearer invalid.token.here")
            self.assertEqual(ctx.exception.status_code, 401)

            with patch("app.auth.firebase_auth.google.oauth2.id_token.verify_firebase_token", return_value={"sub": "uid-99", "email": "op@antariksh.os"}):
                user = fa.verify_raw_token("Bearer valid.mock.jwt")
                self.assertEqual(user.uid, "uid-99")
                self.assertEqual(user.email, "op@antariksh.os")
                self.assertFalse(user.is_admin)

    def test_fetch_live_forwards_radius_m(self) -> None:
        app.dependency_overrides[get_current_user] = lambda: FirebaseUser("uid-1", "a@example.com", False)
        mock_scenes = (
            "https://example.com/sar.png",
            "https://example.com/sar2.png",
            "https://example.com/opt.png",
            "https://example.com/cld.png",
            "https://example.com/prior.png",
        )
        mock_infer = {
            "run_id": "run-123",
            "cloud_free_url": "https://example.com/out.png",
            "uncertainty_url": "https://example.com/unc.png",
            "mode": "onnx",
        }
        with (
            patch("local_api._fetch_live_scenes_sync", return_value=mock_scenes) as fetch_mock,
            patch("local_api.run_inference", new=AsyncMock(return_value=mock_infer)),
        ):
            res = self.client.post(
                "/api/fetch_live",
                json={
                    "lat": 18.5204,
                    "lng": 73.8567,
                    "date_start": "2026-11-01",
                    "date_end": "2026-12-26",
                    "radius_m": 1200,
                },
            )
        self.assertEqual(res.status_code, 200)
        self.assertEqual(fetch_mock.call_args.args[5], 1200)
        body = res.json()
        self.assertEqual(body["radius_m"], 1200)
        self.assertEqual(body["buffer_km"], 1.2)

    def test_analyze_land_forwards_radius_m(self) -> None:
        app.dependency_overrides[get_current_user] = lambda: FirebaseUser("uid-1", "a@example.com", False)
        mock_land = {
            "farmland": 31,
            "urban": 56,
            "water": 1,
            "vegetation": 11,
            "segmentation_url": "https://example.com/seg.png",
            "alpha_earth": {
                "latest_year": 2025,
                "baseline_year": 2021,
                "embedding_url": "https://example.com/emb.png",
                "change_url": "https://example.com/chg.png",
                "changed_pct": 12.6,
                "mean_shift": 0.0152,
            },
        }
        with patch("local_api._analyze_land_sync", return_value=mock_land) as land_mock:
            res = self.client.post(
                "/api/analyze_land",
                json={
                    "lat": 18.5204,
                    "lng": 73.8567,
                    "date_start": "2026-11-01",
                    "date_end": "2026-12-26",
                    "radius_m": 1200,
                },
            )
        self.assertEqual(res.status_code, 200)
        self.assertEqual(land_mock.call_args.args[3], 1200)
        self.assertEqual(res.json()["alpha_earth"]["changed_pct"], 12.6)


if __name__ == "__main__":
    unittest.main()

