import asyncio
import base64
import io
import os
import sys
import threading
import unittest
from concurrent.futures import ThreadPoolExecutor
from types import SimpleNamespace
from unittest.mock import patch

import httpx
import numpy as np
from fastapi import HTTPException
from fastapi.testclient import TestClient
from PIL import Image

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

import local_api  # noqa: E402
from app.auth.firebase_auth import FirebaseUser  # noqa: E402
from app.services.inference_service import _fuse_with_clear_optical, _laplacian_pyramid_blend  # noqa: E402
from app.utils.security import RateLimiter  # noqa: E402
from models.upscaler import MAX_UPSCALE_DIM, enhance_image_base64  # noqa: E402


class _FakeEEExpr:
    """Minimal fluent stand-in for Earth Engine lazy graph objects."""

    def __init__(self, *, size=1, info=None, thumb="https://earthengine.googleapis.com/mock.png"):
        self._size = size
        self._info = info
        self._thumb = thumb

    def filterBounds(self, *_):
        return self

    def filterDate(self, *_):
        return self

    def filter(self, *_):
        return self

    def sort(self, *_):
        return self

    def select(self, *_):
        return self

    def mosaic(self):
        return self

    def limit(self, *_):
        return self

    def size(self):
        return self

    def first(self):
        return self

    def normalizedDifference(self, *_):
        return self

    def rename(self, *_):
        return self

    def gt(self, *_):
        return self

    def lte(self, *_):
        return self

    def And(self, *_):
        return self

    def Not(self):
        return self

    def neq(self, *_):
        return self

    def updateMask(self, *_):
        return self

    def where(self, *_):
        return self

    def reduceRegion(self, **_):
        return self

    def visualize(self, **kwargs):
        if kwargs.get("min") is None or kwargs.get("max") is None or kwargs["max"] <= kwargs["min"]:
            raise ValueError(f"Invalid visualize bounds: {kwargs}")
        return self

    def getThumbURL(self, *_):
        return self._thumb

    def getInfo(self):
        return self._info if self._info is not None else self._size


class _FakeEEModule:
    class Filter:
        @staticmethod
        def lt(prop, val):
            return ("lt", prop, val)

    class Reducer:
        @staticmethod
        def frequencyHistogram():
            return "hist"

        @staticmethod
        def minMax():
            return "minmax"

    class Geometry:
        @staticmethod
        def Point(coords):
            return SimpleNamespace(buffer=lambda r: SimpleNamespace(bounds=lambda: ("bounds", coords, r)))

    def __init__(self, *, clear_size=1, fallback_size=1, class_stats=None, nasadem_stats=None, glo_stats=None):
        self.clear_size = clear_size
        self.fallback_size = fallback_size
        self.class_stats = class_stats if class_stats is not None else {"class": {"1": 10, "2": 30, "3": 20, "4": 40}}
        self.nasadem_stats = nasadem_stats if nasadem_stats is not None else {"elevation_min": 5, "elevation_max": 120}
        self.glo_stats = glo_stats if glo_stats is not None else {"DEM_min": 510.0, "DEM_max": 977.5}
        self.last_thumb_url = "https://earthengine.googleapis.com/mock_out.png"

    def ImageCollection(self, asset_id):
        if asset_id == "COPERNICUS/DEM/GLO30_2024_1":
            return _FakeEEExpr(info=self.glo_stats, thumb="https://earthengine.googleapis.com/glo30.png")

        outer = self

        class _S2Col(_FakeEEExpr):
            def __init__(self):
                super().__init__(info=outer.class_stats)
                self._thresh = None

            def filter(self, flt):
                if isinstance(flt, tuple) and len(flt) == 3:
                    self._thresh = flt[2]
                return self

            def size(self):
                cnt = outer.clear_size if (self._thresh is not None and self._thresh <= 5) else outer.fallback_size
                return _FakeEEExpr(info=cnt)

        return _S2Col()

    def Image(self, arg):
        if isinstance(arg, str) and "NASADEM" in arg:
            return _FakeEEExpr(info=self.nasadem_stats, thumb="https://earthengine.googleapis.com/nasadem.png")
        return _FakeEEExpr(info=self.class_stats, thumb=self.last_thumb_url)


class ConcurrencyAndRegionTests(unittest.TestCase):
    def setUp(self):
        local_api.app.dependency_overrides.clear()
        self.client = TestClient(local_api.app)

    def tearDown(self):
        local_api.app.dependency_overrides.clear()

    def test_unauthenticated_and_forged_jwt_rejected_all_endpoints(self):
        endpoints = [
            ("/api/fetch_live", {"lat": 35.6762, "lng": 139.6503, "date_start": "2026-11-01", "date_end": "2026-12-01"}),
            ("/api/analyze_land", {"lat": 51.5074, "lng": -0.1278, "date_start": "2026-11-01", "date_end": "2026-12-01"}),
            ("/api/fetch_3d", {"lat": 65.0, "lng": 14.0, "date_start": "2026-11-01", "date_end": "2026-12-01"}),
            ("/api/predict", {"sar_url": "https://example.com/s.png", "optical_url": "https://example.com/o.png"}),
            ("/api/enhance", {"image_url": "https://example.com/c.png"}),
        ]
        bad_headers = [
            {},
            {"Authorization": "Bearer "},
            {"Authorization": "Bearer forged.jwt.payload"},
            {"Authorization": "Basic ZHVtbXk="},
        ]
        with patch.object(local_api.settings, "allow_dev_auth_bypass", False):
            for path, body in endpoints:
                for hdrs in bad_headers:
                    res = self.client.post(path, json=body, headers=hdrs)
                    self.assertEqual(res.status_code, 401, f"Expected 401 for {path} with {hdrs}, got {res.status_code}")

    def test_rate_limiter_concurrent_burst_enforces_exact_cap(self):
        limiter = RateLimiter(max_requests=30, window_seconds=60)
        outcomes = []
        lock = threading.Lock()

        def hit(uid):
            try:
                limiter.check(uid)
                val = 200
            except HTTPException as exc:
                val = exc.status_code
            with lock:
                outcomes.append(val)

        with ThreadPoolExecutor(max_workers=12) as pool:
            list(pool.map(hit, ["burst-user"] * 35))

        self.assertEqual(outcomes.count(200), 30)
        self.assertEqual(outcomes.count(429), 5)
        limiter.check("other-user")  # Independent user remains unthrottled

    def test_simultaneous_global_fetch_live_semaphore_bound(self):
        local_api.app.dependency_overrides[local_api.get_rate_limited_user] = lambda: FirebaseUser(
            uid="test-user", email="tester@antrikshos.xyz", is_admin=False
        )

        active = 0
        max_active = 0

        def fake_scenes(lat, lng, date_start, date_end, prefer_cloudy=False, radius_m=5000):
            tag = f"{lat}_{lng}".replace(".", "_")
            return (
                f"https://earthengine.googleapis.com/sar_{tag}.png",
                f"https://earthengine.googleapis.com/sarm_{tag}.png",
                f"https://earthengine.googleapis.com/opt_{tag}.png",
                f"https://earthengine.googleapis.com/msk_{tag}.png",
                None,
            )

        async def fake_infer(sar_url, optical_url, user_id, clear_url=None, sar_model_url=None, cloud_mask_url=None):
            nonlocal active, max_active
            active += 1
            max_active = max(max_active, active)
            await asyncio.sleep(0.08)
            active -= 1
            run_id = os.path.basename(sar_url).replace(".png", "")
            return {
                "run_id": run_id,
                "cloud_free_url": f"https://cdn.example.com/out_{run_id}.png",
                "uncertainty_url": "https://cdn.example.com/unc.png",
                "mode": "Mock ONNX",
            }

        cities = [
            (35.6762, 139.6503),   # Tokyo
            (51.5074, -0.1278),    # London
            (19.0760, 72.8777),    # Mumbai
            (40.7128, -74.0060),   # New York
            (-33.8688, 151.2093),  # Sydney
            (0.0, 0.0),            # Equator / Prime Meridian
        ]

        async def _run_concurrent():
            async with httpx.AsyncClient(
                transport=httpx.ASGITransport(app=local_api.app), base_url="http://test"
            ) as async_client:
                return await asyncio.gather(
                    *(
                        async_client.post(
                            "/api/fetch_live",
                            json={
                                "lat": lat,
                                "lng": lng,
                                "date_start": "2026-11-01",
                                "date_end": "2026-12-01",
                                "radius_m": 1200,
                            },
                        )
                        for lat, lng in cities
                    )
                )

        with patch.object(local_api, "_fetch_live_scenes_sync", side_effect=fake_scenes), patch.object(
            local_api, "run_inference", side_effect=fake_infer
        ):
            responses = asyncio.run(_run_concurrent())

        self.assertTrue(all(r.status_code == 200 for r in responses), [r.text for r in responses])
        self.assertGreaterEqual(max_active, 2, "Expected simultaneous calls to actually overlap under semaphore")
        self.assertLessEqual(max_active, 2, "Semaphore limit exceeded 2 concurrent inferences")
        self.assertEqual(len({r.json()["cloud_free_url"] for r in responses}), len(cities))
        self.assertIn((0.0, 0.0), [(r.json()["lat"], r.json()["lng"]) for r in responses])

    def test_analyze_land_fallback_and_empty_ocean_404(self):
        cloudy_ee = _FakeEEModule(clear_size=0, fallback_size=1)
        with patch.object(local_api, "ensure_gee"), patch.object(
            local_api, "_fetch_alpha_earth_insights", return_value=None
        ), patch.dict(sys.modules, {"ee": cloudy_ee}):
            res = local_api._analyze_land_sync(51.5074, -0.1278, "2026-12-01", 2000)
        self.assertEqual(res["water"] + res["vegetation"] + res["farmland"] + res["urban"], 100)

        empty_ee = _FakeEEModule(clear_size=0, fallback_size=0)
        with patch.object(local_api, "ensure_gee"), patch.dict(sys.modules, {"ee": empty_ee}):
            with self.assertRaises(HTTPException) as ctx:
                local_api._analyze_land_sync(0.0, 0.0, "2026-12-01", 2000)
        self.assertEqual(ctx.exception.status_code, 404)

    def test_fetch_3d_glo30_fallback_flat_guard_and_ocean_404(self):
        # 1. NASADEM void (e.g. Oslo >60N) -> falls back to COPERNICUS/DEM/GLO30_2024_1
        oslo_ee = _FakeEEModule(
            nasadem_stats={"elevation_min": None, "elevation_max": None},
            glo_stats={"DEM_min": 509.7, "DEM_max": 977.7},
        )
        with patch.object(local_api, "ensure_gee"), patch.dict(sys.modules, {"ee": oslo_ee}):
            res = local_api._fetch_3d_sync(65.0, 14.0, 2000)
        self.assertAlmostEqual(res["min_elev"], 509.7)
        self.assertEqual(res["heightmap_url"], "https://earthengine.googleapis.com/glo30.png")

        # 2. Flat delta (min == max) must not crash visualize(min=12, max=12)
        flat_ee = _FakeEEModule(nasadem_stats={"elevation_min": 12, "elevation_max": 12})
        with patch.object(local_api, "ensure_gee"), patch.dict(sys.modules, {"ee": flat_ee}):
            flat_res = local_api._fetch_3d_sync(22.0, 89.0, 1200)
        self.assertEqual(flat_res["min_elev"], 12)
        self.assertEqual(flat_res["max_elev"], 12)

        # 3. Both void (deep ocean) -> clean 404
        ocean_ee = _FakeEEModule(
            nasadem_stats={"elevation_min": None, "elevation_max": None},
            glo_stats={"DEM_min": None, "DEM_max": None},
        )
        with patch.object(local_api, "ensure_gee"), patch.dict(sys.modules, {"ee": ocean_ee}):
            with self.assertRaises(HTTPException) as ctx:
                local_api._fetch_3d_sync(0.0, 0.0, 2000)
        self.assertEqual(ctx.exception.status_code, 404)

    def test_upscaler_aspect_preserving_cap(self):
        buf_small = io.BytesIO()
        Image.new("RGB", (256, 256), (10, 20, 30)).save(buf_small, format="PNG")
        out_small = enhance_image_base64(buf_small.getvalue())
        img_small = Image.open(io.BytesIO(base64.b64decode(out_small.split(",", 1)[1])))
        self.assertEqual(img_small.size, (1024, 1024))

        buf_large = io.BytesIO()
        Image.new("RGB", (800, 600), (10, 20, 30)).save(buf_large, format="PNG")
        out_large = enhance_image_base64(buf_large.getvalue())
        img_large = Image.open(io.BytesIO(base64.b64decode(out_large.split(",", 1)[1])))
        self.assertEqual(img_large.size, (MAX_UPSCALE_DIM, 1536))

    def test_request_validation_bounds_including_equator(self):
        local_api.app.dependency_overrides[local_api.get_rate_limited_user] = lambda: FirebaseUser(
            uid="test-user", email="tester@antrikshos.xyz", is_admin=False
        )
        for bad in [
            {"lat": 95.0, "lng": 73.8, "date_start": "2026-11-01", "date_end": "2026-12-01"},
            {"lat": 18.5, "lng": 181.0, "date_start": "2026-11-01", "date_end": "2026-12-01"},
            {"lat": 18.5, "lng": 73.8, "date_start": "2026-12-05", "date_end": "2026-12-01"},
            {"lat": 18.5, "lng": 73.8, "date_start": "2026-11-01", "date_end": "2026-12-01", "radius_m": 50},
        ]:
            res = self.client.post("/api/fetch_3d", json=bad)
            self.assertEqual(res.status_code, 422, f"Expected 422 for {bad}, got {res.status_code}")

    def test_season_aligned_fusion_reduces_cloud_error_and_stays_bounded(self):
        rng = np.random.default_rng(7)
        gt = np.clip(0.25 + 0.35 * rng.random((64, 64, 3), dtype=np.float32), 0.0, 1.0)
        # Simulate shifted-season clear prior (darker/red-shifted) + 30% cloudy optical zone
        prior = np.clip(gt * 0.7 + np.array([0.08, -0.04, -0.06], dtype=np.float32), 0.0, 1.0)
        mask = np.zeros((64, 64), dtype=np.float32)
        mask[16:48, 16:48] = 1.0
        cloudy = gt * (1.0 - mask[..., None]) + 0.92 * mask[..., None]
        pred_unet = np.clip(gt * 0.8 + 0.1, 0.0, 1.0)
        sar = np.full((64, 64, 3), 0.5, dtype=np.float32)

        fused = _fuse_with_clear_optical(pred_unet, cloudy, mask, sar=sar, clear_optical=prior)
        self.assertEqual(fused.shape, gt.shape)
        self.assertTrue(np.isfinite(fused).all())
        self.assertLess(float(np.mean(np.abs(fused - gt))), float(np.mean(np.abs(cloudy - gt))))

    def test_laplacian_pyramid_blend_preserves_clear_region_and_bounds(self):
        fg = np.full((128, 128, 3), 0.2, dtype=np.float32)
        bg = np.full((128, 128, 3), 0.8, dtype=np.float32)
        mask = np.zeros((128, 128), dtype=np.float32)
        mask[16:112, 16:112] = 1.0
        out = _laplacian_pyramid_blend(fg, bg, mask)
        self.assertTrue(out.shape == (128, 128, 3))
        self.assertTrue(np.all(out >= 0.0) and np.all(out <= 1.0))
        self.assertGreater(float(out[:4, :4].mean()), 0.75)
        self.assertLess(float(out[56:72, 56:72].mean()), 0.25)

    def test_fetch_live_forwards_satellite_capture_dates(self):
        local_api.app.dependency_overrides[local_api.get_rate_limited_user] = lambda: FirebaseUser(
            uid="test-user", email="tester@antrikshos.xyz", is_admin=False
        )

        async def fake_infer(sar_url, optical_url, user_id, clear_url=None, sar_model_url=None, cloud_mask_url=None):
            return {
                "run_id": "run123",
                "cloud_free_url": "https://cdn.example.com/cf.png",
                "uncertainty_url": "https://cdn.example.com/unc.png",
                "mode": "model",
            }

        seven_tuple = (
            "https://earthengine.googleapis.com/sar.png",
            "https://earthengine.googleapis.com/sarm.png",
            "https://earthengine.googleapis.com/opt.png",
            "https://earthengine.googleapis.com/msk.png",
            None,
            "2026-12-26",
            "2026-12-24",
        )
        with patch.object(local_api, "_fetch_live_scenes_sync", return_value=seven_tuple), patch.object(
            local_api, "run_inference", side_effect=fake_infer
        ):
            res = self.client.post(
                "/api/fetch_live",
                json={"lat": 18.5204, "lng": 73.8567, "date_start": "2026-11-29", "date_end": "2026-12-29", "radius_m": 1200},
            )
        self.assertEqual(res.status_code, 200)
        body = res.json()
        self.assertEqual(body["sar_date"], "2026-12-26")
        self.assertEqual(body["optical_date"], "2026-12-24")

    def test_prefer_cloudy_picks_highest_local_aoi_cloud_cover(self):
        class _SceneImg(_FakeEEExpr):
            def __init__(self, label, tile_cld, local_cld, cap_date):
                super().__init__(thumb=f"https://earthengine.googleapis.com/{label}.png")
                self.label = label
                self.tile_cld = tile_cld
                self.local_cld = local_cld
                self.cap_date = cap_date
                self.props = {"CLOUDY_PIXEL_PERCENTAGE": tile_cld}

            def select(self, *_):
                return self

            def divide(self, *_):
                return self

            def eq(self, *_):
                return self

            def Or(self, *_):
                return self

            def toFloat(self):
                return self

            def multiply(self, *_):
                return self

            def max(self, *_):
                return self

            def set(self, k, v):
                clone = _SceneImg(self.label, self.tile_cld, self.local_cld, self.cap_date)
                clone.props = dict(self.props)
                clone.props[k] = v
                return clone

            def reduceRegion(self, **_):
                return SimpleNamespace(get=lambda key: self.local_cld)

            def date(self):
                return SimpleNamespace(format=lambda _fmt: SimpleNamespace(getInfo=lambda: self.cap_date))

            def get(self, prop):
                return SimpleNamespace(getInfo=lambda: f"COPERNICUS/S2_SR_HARMONIZED/{self.label}" if prop == "system:id" else self.props.get(prop))

        s1_img = _SceneImg("s1_dec18", 0.0, 0.0, "2026-12-18")
        decoy_s2 = _SceneImg("decoy_clear_aoi", 77.7, 0.5, "2026-12-14")
        whiteout_s2 = _SceneImg("whiteout_aoi", 88.0, 100.0, "2026-12-10")
        real_cloudy_s2 = _SceneImg("real_cloudy_aoi", 67.8, 50.1, "2026-12-01")

        class _Num(float):
            def lt(self, other):
                return _Num(1.0 if self < other else 0.0)

            def lte(self, other):
                return _Num(1.0 if self <= other else 0.0)

            def subtract(self, other):
                return _Num(float(self) - float(other))

            def multiply(self, other):
                return _Num(float(self) * float(other))

            def abs(self):
                return _Num(abs(float(self)))

        class _Col(_FakeEEExpr):
            def __init__(self, items):
                super().__init__()
                self.items = list(items)

            def filter(self, flt):
                if isinstance(flt, tuple) and len(flt) == 3:
                    op, prop, val = flt
                    if op == "gte":
                        return _Col([i for i in self.items if i.props.get(prop, 0) >= val])
                    if op == "lte":
                        return _Col([i for i in self.items if i.props.get(prop, 0) <= val])
                    if op == "lt":
                        return _Col([i for i in self.items if i.props.get(prop, 0) < val])
                return self

            def sort(self, prop, asc=True):
                return _Col(sorted(self.items, key=lambda i: i.props.get(prop, 0), reverse=not asc))

            def limit(self, n):
                return _Col(self.items[:n])

            def map(self, fn):
                return _Col([fn(i) for i in self.items])

            def select(self, *_):
                return self

            def median(self):
                return self.items[0] if self.items else real_cloudy_s2

            def size(self):
                return _FakeEEExpr(info=len(self.items))

            def first(self):
                return self.items[0] if self.items else None

        class _LocalScoreEE(_FakeEEModule):
            Number = _Num

            class Filter(_FakeEEModule.Filter):
                @staticmethod
                def gte(prop, val):
                    return ("gte", prop, val)

                @staticmethod
                def lte(prop, val):
                    return ("lte", prop, val)

                @staticmethod
                def listContains(*_):
                    return ("list",)

                @staticmethod
                def eq(*_):
                    return ("eq",)

                @staticmethod
                def calendarRange(*_):
                    return ("cal",)

            class Reducer(_FakeEEModule.Reducer):
                @staticmethod
                def mean():
                    return "mean"

            class Algorithms:
                @staticmethod
                def If(cond, true_val, false_val):
                    return true_val if cond else false_val

            def Image(self, arg):
                if isinstance(arg, str) and arg.startswith("COPERNICUS/S2_SR_HARMONIZED/"):
                    label = arg.split("/")[-1]
                    for it in (decoy_s2, whiteout_s2, real_cloudy_s2):
                        if it.label == label:
                            return it
                return super().Image(arg)

            def ImageCollection(self, asset_id):
                if "S1_GRD" in asset_id:
                    return _Col([s1_img])
                return _Col([decoy_s2, whiteout_s2, real_cloudy_s2])

        with patch.object(local_api, "ensure_gee"), patch.dict(sys.modules, {"ee": _LocalScoreEE()}):
            res = local_api._fetch_live_scenes_sync(18.5204, 73.8567, "2026-11-30", "2026-12-30", True, 1200)

        self.assertIn("real_cloudy_aoi.png", res[2])
        self.assertEqual(res[5], "2026-12-18")
        self.assertEqual(res[6], "2026-12-01")


if __name__ == "__main__":
    unittest.main()
