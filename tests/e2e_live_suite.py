"""End-to-end live verification for auth guards, concurrent global telemetry, and UI login/register flows."""

from concurrent.futures import ThreadPoolExecutor
import os
import urllib.error
import urllib.request
import json

import pytest
from playwright.sync_api import sync_playwright

FRONTEND_URL = os.environ.get("ANTARIKSH_FRONTEND_URL", "https://www.antrikshos.xyz").rstrip("/")
BACKEND_URL = os.environ.get("ANTARIKSH_BACKEND_URL", "https://antariksh-os-api.onrender.com").rstrip("/")


def _http_call(
    url: str,
    method: str = "GET",
    payload: dict | None = None,
    headers: dict | None = None,
    timeout: int = 60,
):
    data = json.dumps(payload).encode("utf-8") if payload is not None else None
    req_headers = {"User-Agent": "antriksh-os-e2e/1.0"}
    if payload is not None:
        req_headers["Content-Type"] = "application/json"
    if headers:
        req_headers.update(headers)
    req = urllib.request.Request(url, data=data, method=method, headers=req_headers)
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            return resp.status, json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as err:
        raw = err.read().decode("utf-8", errors="ignore")
        try:
            body = json.loads(raw)
        except Exception:
            body = raw
        return err.code, body


def warm_backend():
    """Wake Render Free tier before firing concurrent auth probes."""
    status, _ = _http_call(f"{BACKEND_URL}/api/health", timeout=80)
    assert status == 200, f"Backend health check returned {status}"


def test_simultaneous_wrong_credentials_rejected_all_endpoints():
    warm_backend()
    protected_calls = [
        ("/api/fetch_live", {"lat": 35.6762, "lng": 139.6503, "date_start": "2026-11-01", "date_end": "2026-12-01"}),
        ("/api/analyze_land", {"lat": 51.5074, "lng": -0.1278, "date_start": "2026-11-01", "date_end": "2026-12-01"}),
        ("/api/fetch_3d", {"lat": 19.0760, "lng": 72.8777, "date_start": "2026-11-01", "date_end": "2026-12-01"}),
        ("/api/predict", {"sar_url": "https://example.com/sar.png", "optical_url": "https://example.com/opt.png"}),
        ("/api/enhance", {"image_url": "https://example.com/cf.png"}),
    ]
    cases = []
    for path, body in protected_calls:
        cases.append((path, body, {}))
        cases.append((path, body, {"Authorization": "Bearer wrong.forged.token"}))

    def probe(item):
        path, body, hdrs = item
        status, _ = _http_call(f"{BACKEND_URL}{path}", method="POST", payload=body, headers=hdrs)
        return path, status

    with ThreadPoolExecutor(max_workers=10) as pool:
        results = list(pool.map(probe, cases))

    assert all(code == 401 for _, code in results), f"Unexpected auth codes: {results}"


def test_simultaneous_global_non_pune_telemetry():
    locations = [
        ("Pune", 18.5204, 73.8567, 200),
        ("Mumbai", 19.0760, 72.8777, 200),
        ("Tokyo", 35.6762, 139.6503, 200),
        ("London", 51.5074, -0.1278, 200),
        ("Equator", 0.0, 0.0, 200),
        ("Sydney", -33.8688, 151.2093, 200),
        ("NewYork", 40.7128, -74.0060, 200),
        ("InvalidLat", 95.0, 0.0, 400),
        ("InvalidText", "abc", "73.85", 400),
    ]

    def query(loc):
        name, lat, lng, expected = loc
        status, body = _http_call(f"{FRONTEND_URL}/api/telemetry?lat={lat}&lng={lng}")
        return name, status, expected, body

    with ThreadPoolExecutor(max_workers=9) as pool:
        results = list(pool.map(query, locations))

    for name, status, expected, body in results:
        assert status == expected, f"{name}: expected {expected}, got {status} ({body})"
        if expected == 200:
            assert isinstance(body.get("aircraft"), list)
            assert isinstance(body.get("earthquakes"), list)
            assert isinstance(body.get("satellites"), list) and len(body["satellites"]) > 0, f"{name} missing SGP4 sats"


def test_ui_unauthenticated_guards_and_wrong_credentials_browser():
    with sync_playwright() as p:
        browser = p.chromium.launch(channel="chrome", headless=True)
        try:
            ctx = browser.new_context()
            page = ctx.new_page()

            for protected in ["/dashboard", "/cloud-removal", "/profile", "/settings"]:
                page.goto(f"{FRONTEND_URL}{protected}", wait_until="domcontentloaded", timeout=25000)
                page.wait_for_url(f"{FRONTEND_URL}/**", timeout=8000)
                page.wait_for_timeout(1200)
                assert page.url.rstrip("/") == FRONTEND_URL, f"{protected} did not redirect: {page.url}"

            # Wrong-credential sign-in rejected cleanly on /
            page.goto(f"{FRONTEND_URL}/", wait_until="domcontentloaded", timeout=25000)
            page.wait_for_selector("input[type='email']", timeout=15000)
            page.fill("input[type='email']", "wrong.user@antrikshos.invalid")
            page.fill("input[type='password']", "WrongPass@1234")
            page.click("button[type='submit']")
            page.get_by_text("Invalid email or password.").wait_for(timeout=10000)
            body_text = page.inner_text("body")
            assert "Invalid email or password." in body_text, f"Missing login error banner: {body_text[:300]}"
            assert page.url.rstrip("/") == FRONTEND_URL

            # Registration client validation rejects short passwords (<8 chars) & stays on /register
            page.goto(f"{FRONTEND_URL}/register", wait_until="domcontentloaded", timeout=25000)
            page.wait_for_selector("input[type='email']", timeout=15000)
            page.fill("input[type='email']", "invalid.signup@antrikshos.invalid")
            pw = page.locator("input[type='password']").first
            pw.fill("short1")
            page.click("button[type='submit']")
            page.wait_for_timeout(400)
            assert "/register" in page.url
            assert pw.evaluate("el => el.checkValidity()") is False
        finally:
            browser.close()


if __name__ == "__main__":
    raise SystemExit(pytest.main([__file__, "-v"]))

