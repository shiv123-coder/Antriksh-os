"""Run full ANTARIKSH-OS test matrix and generate CSV + Markdown test reports."""

from concurrent.futures import ThreadPoolExecutor
import csv
from datetime import datetime, timezone
import json
import os
import subprocess
import sys
import time
import urllib.error
import urllib.request

from playwright.sync_api import sync_playwright

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from e2e_live_suite import BACKEND_URL, FRONTEND_URL, _http_call, warm_backend  # noqa: E402

ROOT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BACKEND_PYTHON = os.path.join(ROOT_DIR, "aether-sar", "backend", ".venv", "Scripts", "python.exe")
CSV_OUT = os.path.join(ROOT_DIR, "tests", "test_results.csv")
MD_OUT = os.path.join(ROOT_DIR, "docs", "TEST_RESULTS.md")

BACKEND_RUNNER_SNIPPET = """
import contextlib, io, json, sys, time, unittest
suite = unittest.defaultTestLoader.discover("tests")
records = []

class JsonResult(unittest.TestResult):
    def startTest(self, test):
        super().startTest(test)
        self._t0 = time.perf_counter()
    def _rec(self, test, status, detail=""):
        records.append({
            "id": test.id(),
            "method": getattr(test, "_testMethodName", test.id()),
            "status": status,
            "ms": round((time.perf_counter() - self._t0) * 1000),
            "detail": detail,
        })
    def addSuccess(self, test):
        super().addSuccess(test)
        self._rec(test, "PASS")
    def addFailure(self, test, err):
        super().addFailure(test, err)
        self._rec(test, "FAIL", self._exc_info_to_string(err, test).splitlines()[-1])
    def addError(self, test, err):
        super().addError(test, err)
        self._rec(test, "FAIL", self._exc_info_to_string(err, test).splitlines()[-1])
    def addSkip(self, test, reason):
        super().addSkip(test, reason)
        self._rec(test, "FAIL", f"skipped: {reason}")

buf = io.StringIO()
with contextlib.redirect_stdout(buf), contextlib.redirect_stderr(buf):
    res = JsonResult()
    suite.run(res)
print(json.dumps({"ok": res.wasSuccessful(), "records": records}))
"""


def run_live_auth_cases():
    warm_backend()
    endpoints = [
        ("/api/fetch_live", {"lat": 35.6762, "lng": 139.6503, "date_start": "2026-11-01", "date_end": "2026-12-01"}),
        ("/api/analyze_land", {"lat": 51.5074, "lng": -0.1278, "date_start": "2026-11-01", "date_end": "2026-12-01"}),
        ("/api/fetch_3d", {"lat": 19.0760, "lng": 72.8777, "date_start": "2026-11-01", "date_end": "2026-12-01"}),
        ("/api/predict", {"sar_url": "https://example.com/sar.png", "optical_url": "https://example.com/opt.png"}),
        ("/api/enhance", {"image_url": "https://example.com/cf.png"}),
    ]
    tasks = []
    idx = 1
    for path, body in endpoints:
        tasks.append((f"TC-AUTH-{idx:02d}", path, body, {}, "No Authorization header"))
        idx += 1
        tasks.append((f"TC-AUTH-{idx:02d}", path, body, {"Authorization": "Bearer wrong.forged.token"}, "Forged Bearer JWT"))
        idx += 1

    def probe(item):
        tc_id, path, body, hdrs, label = item
        t0 = time.perf_counter()
        code, _ = _http_call(f"{BACKEND_URL}{path}", method="POST", payload=body, headers=hdrs)
        ms = round((time.perf_counter() - t0) * 1000)
        return {
            "tc_id": tc_id,
            "suite": "Live API Auth",
            "title": f"Reject {label} on {path}",
            "inputs": f"POST {path} ({label})",
            "expected": "HTTP 401 Unauthorized",
            "actual": f"HTTP {code} ({ms} ms)",
            "status": "PASS" if code == 401 else "FAIL",
        }

    with ThreadPoolExecutor(max_workers=10) as pool:
        return list(pool.map(probe, tasks))


def run_cors_cases():
    rows = []
    checks = [
        ("TC-CORS-01", "https://www.antrikshos.xyz", 200, "https://www.antrikshos.xyz"),
        ("TC-CORS-02", "https://evil.example.com", 400, None),
    ]
    for tc_id, origin, exp_code, exp_acao in checks:
        req = urllib.request.Request(
            f"{BACKEND_URL}/api/fetch_live",
            method="OPTIONS",
            headers={
                "Origin": origin,
                "Access-Control-Request-Method": "POST",
                "Access-Control-Request-Headers": "authorization,content-type",
            },
        )
        t0 = time.perf_counter()
        try:
            with urllib.request.urlopen(req, timeout=15) as resp:
                code, acao = resp.status, resp.headers.get("access-control-allow-origin")
        except urllib.error.HTTPError as err:
            code, acao = err.code, err.headers.get("access-control-allow-origin")
        ms = round((time.perf_counter() - t0) * 1000)
        ok = code == exp_code and acao == exp_acao
        rows.append(
            {
                "tc_id": tc_id,
                "suite": "Live CORS",
                "title": f"CORS preflight from {origin}",
                "inputs": f"OPTIONS Origin={origin}",
                "expected": f"HTTP {exp_code}, ACAO={exp_acao}",
                "actual": f"HTTP {code}, ACAO={acao} ({ms} ms)",
                "status": "PASS" if ok else "FAIL",
            }
        )
    return rows


def run_global_telemetry_cases():
    locations = [
        ("TC-GEO-01", "Pune (Baseline)", 18.5204, 73.8567, 200),
        ("TC-GEO-02", "Mumbai", 19.0760, 72.8777, 200),
        ("TC-GEO-03", "Tokyo", 35.6762, 139.6503, 200),
        ("TC-GEO-04", "London", 51.5074, -0.1278, 200),
        ("TC-GEO-05", "Equator / Prime Meridian", 0.0, 0.0, 200),
        ("TC-GEO-06", "Sydney", -33.8688, 151.2093, 200),
        ("TC-GEO-07", "New York", 40.7128, -74.0060, 200),
        ("TC-GEO-08", "Out-of-range Latitude", 95.0, 0.0, 400),
        ("TC-GEO-09", "Non-numeric Coordinate", "abc", "73.85", 400),
    ]

    def query(item):
        tc_id, name, lat, lng, expected = item
        t0 = time.perf_counter()
        code, body = _http_call(f"{FRONTEND_URL}/api/telemetry?lat={lat}&lng={lng}")
        ms = round((time.perf_counter() - t0) * 1000)
        if expected == 200:
            sats = len(body.get("satellites", [])) if isinstance(body, dict) else 0
            planes = len(body.get("aircraft", [])) if isinstance(body, dict) else 0
            ok = code == 200 and sats > 0
            actual = f"HTTP {code}, {sats} sats, {planes} flights ({ms} ms)"
        else:
            ok = code == expected
            actual = f"HTTP {code} ({ms} ms)"
        return {
            "tc_id": tc_id,
            "suite": "Concurrent Global Telemetry",
            "title": f"Live telemetry at {name}",
            "inputs": f"lat={lat}, lng={lng}",
            "expected": f"HTTP {expected}" + (" + SGP4 satellites" if expected == 200 else ""),
            "actual": actual,
            "status": "PASS" if ok else "FAIL",
        }

    with ThreadPoolExecutor(max_workers=9) as pool:
        return list(pool.map(query, locations))


def run_browser_ui_cases():
    rows = []
    with sync_playwright() as p:
        browser = p.chromium.launch(channel="chrome", headless=True)
        try:
            ctx = browser.new_context()
            page = ctx.new_page()

            for i, route in enumerate(["/dashboard", "/cloud-removal", "/profile", "/settings"], start=1):
                t0 = time.perf_counter()
                page.goto(f"{FRONTEND_URL}{route}", wait_until="domcontentloaded", timeout=25000)
                page.wait_for_url(f"{FRONTEND_URL}/**", timeout=8000)
                page.wait_for_timeout(1200)
                ms = round((time.perf_counter() - t0) * 1000)
                ok = page.url.rstrip("/") == FRONTEND_URL
                rows.append(
                    {
                        "tc_id": f"TC-UI-{i:02d}",
                        "suite": "Playwright UI Auth",
                        "title": f"Unauthenticated visit to {route}",
                        "inputs": f"GET {route} (signed out)",
                        "expected": f"Redirect to {FRONTEND_URL}/",
                        "actual": f"Landed on {page.url} ({ms} ms)",
                        "status": "PASS" if ok else "FAIL",
                    }
                )

            t0 = time.perf_counter()
            page.goto(f"{FRONTEND_URL}/", wait_until="domcontentloaded", timeout=25000)
            page.wait_for_selector("input[type='email']", timeout=15000)
            page.fill("input[type='email']", "wrong.user@antrikshos.invalid")
            page.fill("input[type='password']", "WrongPass@1234")
            page.click("button[type='submit']")
            page.get_by_text("Invalid email or password.").wait_for(timeout=10000)
            ms = round((time.perf_counter() - t0) * 1000)
            has_err = "Invalid email or password." in page.inner_text("body")
            ok = has_err and page.url.rstrip("/") == FRONTEND_URL
            rows.append(
                {
                    "tc_id": "TC-UI-05",
                    "suite": "Playwright UI Auth",
                    "title": "Wrong credentials login rejection",
                    "inputs": "wrong.user@antrikshos.invalid / WrongPass@1234",
                    "expected": "Banner 'Invalid email or password.' and stay on /",
                    "actual": f"Banner={has_err}, url={page.url} ({ms} ms)",
                    "status": "PASS" if ok else "FAIL",
                }
            )

            t0 = time.perf_counter()
            page.goto(f"{FRONTEND_URL}/register", wait_until="domcontentloaded", timeout=25000)
            page.wait_for_selector("input[type='email']", timeout=15000)
            page.fill("input[type='email']", "invalid.signup@antrikshos.invalid")
            pw = page.locator("input[type='password']").first
            pw.fill("short1")
            page.click("button[type='submit']")
            page.wait_for_timeout(400)
            ms = round((time.perf_counter() - t0) * 1000)
            invalid_pw = pw.evaluate("el => el.checkValidity()") is False
            ok = "/register" in page.url and invalid_pw
            rows.append(
                {
                    "tc_id": "TC-UI-06",
                    "suite": "Playwright UI Auth",
                    "title": "Registration blocks weak <8-char password",
                    "inputs": "password='short1' on /register",
                    "expected": "HTML5 validity false, stays on /register",
                    "actual": f"checkValidity={not invalid_pw}, url={page.url} ({ms} ms)",
                    "status": "PASS" if ok else "FAIL",
                }
            )
        finally:
            browser.close()
    return rows


def run_backend_unit_cases():
    py = BACKEND_PYTHON if os.path.exists(BACKEND_PYTHON) else sys.executable
    backend_dir = os.path.join(ROOT_DIR, "aether-sar", "backend")
    proc = subprocess.run(
        [py, "-c", BACKEND_RUNNER_SNIPPET],
        cwd=backend_dir,
        capture_output=True,
        text=True,
        check=False,
    )
    payload = json.loads(proc.stdout.strip().splitlines()[-1])
    rows = []
    for i, rec in enumerate(payload["records"], start=1):
        module = rec["id"].split(".")[0]
        rows.append(
            {
                "tc_id": f"TC-BE-{i:02d}",
                "suite": f"Backend Unit ({module})",
                "title": rec["method"].replace("test_", "").replace("_", " "),
                "inputs": rec["id"],
                "expected": "Pass without errors",
                "actual": f"{rec['status']} ({rec['ms']} ms)" + (f": {rec['detail']}" if rec["detail"] else ""),
                "status": rec["status"],
            }
        )
    return rows, 0 if payload["ok"] else 1


def run_frontend_checks():
    fe_dir = os.path.join(ROOT_DIR, "frontend")
    rows = []
    for tc_id, script_name, cmd in [
        ("TC-FE-01", "Frontend ESLint check", "npm run lint"),
        ("TC-FE-02", "Next.js production build", "npm run build"),
    ]:
        t0 = time.perf_counter()
        proc = subprocess.run(cmd, cwd=fe_dir, shell=True, capture_output=True, text=True, check=False)
        ms = round((time.perf_counter() - t0) * 1000)
        rows.append(
            {
                "tc_id": tc_id,
                "suite": "Frontend Static & Build",
                "title": script_name,
                "inputs": cmd,
                "expected": "Exit code 0",
                "actual": f"Exit code {proc.returncode} ({ms} ms)",
                "status": "PASS" if proc.returncode == 0 else "FAIL",
            }
        )
    return rows


def write_reports(rows):
    os.makedirs(os.path.dirname(CSV_OUT), exist_ok=True)
    os.makedirs(os.path.dirname(MD_OUT), exist_ok=True)

    fields = ["tc_id", "suite", "title", "inputs", "expected", "actual", "status"]
    with open(CSV_OUT, "w", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(f, fieldnames=fields)
        writer.writeheader()
        writer.writerows(rows)

    passed = sum(1 for r in rows if r["status"] == "PASS")
    failed = len(rows) - passed
    stamp = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M:%S UTC")

    lines = [
        "# ANTARIKSH-OS Automated Test Execution Report",
        "",
        f"- **Generated:** {stamp}",
        f"- **Frontend Target:** `{FRONTEND_URL}`",
        f"- **Backend Target:** `{BACKEND_URL}`",
        f"- **Total Test Cases:** {len(rows)} | **Passed:** {passed} | **Failed:** {failed}",
        "",
        "## Test Case Matrix",
        "",
        "| Test Case ID | Suite | Scenario | Inputs / Scope | Expected | Actual Output | Status |",
        "|---|---|---|---|---|---|---|",
    ]
    for r in rows:
        esc = lambda s: str(s).replace("|", "\\|")
        lines.append(
            f"| {r['tc_id']} | {esc(r['suite'])} | {esc(r['title'])} | `{esc(r['inputs'])}` | {esc(r['expected'])} | {esc(r['actual'])} | **{r['status']}** |"
        )
    lines.append("")
    lines.append("## Reproduce Locally")
    lines.append("")
    lines.append("```powershell")
    lines.append("python tests/generate_test_report.py")
    lines.append("```")

    with open(MD_OUT, "w", encoding="utf-8") as f:
        f.write("\n".join(lines) + "\n")


def main():
    rows = []
    rows.extend(run_live_auth_cases())
    rows.extend(run_cors_cases())
    rows.extend(run_global_telemetry_cases())
    rows.extend(run_browser_ui_cases())
    be_rows, be_rc = run_backend_unit_cases()
    rows.extend(be_rows)
    rows.extend(run_frontend_checks())
    write_reports(rows)

    failed = [r for r in rows if r["status"] != "PASS"]
    print(f"Generated {len(rows)} test cases ({len(rows) - len(failed)} PASS, {len(failed)} FAIL)")
    print(f"CSV: {CSV_OUT}")
    print(f"MD : {MD_OUT}")
    if failed or be_rc != 0:
        for f_row in failed:
            print("FAILED:", f_row)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
