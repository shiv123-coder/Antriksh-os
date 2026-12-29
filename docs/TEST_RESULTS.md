# ANTARIKSH-OS Automated Test Execution Report

- **Generated:** 2026-12-29 12:05:38 UTC
- **Frontend Target:** `https://www.antrikshos.xyz`
- **Backend Target:** `https://antariksh-os-api.onrender.com`
- **Total Test Cases:** 52 | **Passed:** 52 | **Failed:** 0

## Test Case Matrix

| Test Case ID | Suite | Scenario | Inputs / Scope | Expected | Actual Output | Status |
|---|---|---|---|---|---|---|
| TC-AUTH-01 | Live API Auth | Reject No Authorization header on /api/fetch_live | `POST /api/fetch_live (No Authorization header)` | HTTP 401 Unauthorized | HTTP 401 (365 ms) | **PASS** |
| TC-AUTH-02 | Live API Auth | Reject Forged Bearer JWT on /api/fetch_live | `POST /api/fetch_live (Forged Bearer JWT)` | HTTP 401 Unauthorized | HTTP 401 (1635 ms) | **PASS** |
| TC-AUTH-03 | Live API Auth | Reject No Authorization header on /api/analyze_land | `POST /api/analyze_land (No Authorization header)` | HTTP 401 Unauthorized | HTTP 401 (376 ms) | **PASS** |
| TC-AUTH-04 | Live API Auth | Reject Forged Bearer JWT on /api/analyze_land | `POST /api/analyze_land (Forged Bearer JWT)` | HTTP 401 Unauthorized | HTTP 401 (647 ms) | **PASS** |
| TC-AUTH-05 | Live API Auth | Reject No Authorization header on /api/fetch_3d | `POST /api/fetch_3d (No Authorization header)` | HTTP 401 Unauthorized | HTTP 401 (697 ms) | **PASS** |
| TC-AUTH-06 | Live API Auth | Reject Forged Bearer JWT on /api/fetch_3d | `POST /api/fetch_3d (Forged Bearer JWT)` | HTTP 401 Unauthorized | HTTP 401 (1523 ms) | **PASS** |
| TC-AUTH-07 | Live API Auth | Reject No Authorization header on /api/predict | `POST /api/predict (No Authorization header)` | HTTP 401 Unauthorized | HTTP 401 (548 ms) | **PASS** |
| TC-AUTH-08 | Live API Auth | Reject Forged Bearer JWT on /api/predict | `POST /api/predict (Forged Bearer JWT)` | HTTP 401 Unauthorized | HTTP 401 (652 ms) | **PASS** |
| TC-AUTH-09 | Live API Auth | Reject No Authorization header on /api/enhance | `POST /api/enhance (No Authorization header)` | HTTP 401 Unauthorized | HTTP 401 (267 ms) | **PASS** |
| TC-AUTH-10 | Live API Auth | Reject Forged Bearer JWT on /api/enhance | `POST /api/enhance (Forged Bearer JWT)` | HTTP 401 Unauthorized | HTTP 401 (1520 ms) | **PASS** |
| TC-CORS-01 | Live CORS | CORS preflight from https://www.antrikshos.xyz | `OPTIONS Origin=https://www.antrikshos.xyz` | HTTP 200, ACAO=https://www.antrikshos.xyz | HTTP 200, ACAO=https://www.antrikshos.xyz (515 ms) | **PASS** |
| TC-CORS-02 | Live CORS | CORS preflight from https://evil.example.com | `OPTIONS Origin=https://evil.example.com` | HTTP 400, ACAO=None | HTTP 400, ACAO=None (243 ms) | **PASS** |
| TC-GEO-01 | Concurrent Global Telemetry | Live telemetry at Pune (Baseline) | `lat=18.5204, lng=73.8567` | HTTP 200 + SGP4 satellites | HTTP 200, 11 sats, 4 flights (2215 ms) | **PASS** |
| TC-GEO-02 | Concurrent Global Telemetry | Live telemetry at Mumbai | `lat=19.076, lng=72.8777` | HTTP 200 + SGP4 satellites | HTTP 200, 11 sats, 1 flights (2121 ms) | **PASS** |
| TC-GEO-03 | Concurrent Global Telemetry | Live telemetry at Tokyo | `lat=35.6762, lng=139.6503` | HTTP 200 + SGP4 satellites | HTTP 200, 11 sats, 35 flights (2097 ms) | **PASS** |
| TC-GEO-04 | Concurrent Global Telemetry | Live telemetry at London | `lat=51.5074, lng=-0.1278` | HTTP 200 + SGP4 satellites | HTTP 200, 11 sats, 35 flights (2340 ms) | **PASS** |
| TC-GEO-05 | Concurrent Global Telemetry | Live telemetry at Equator / Prime Meridian | `lat=0.0, lng=0.0` | HTTP 200 + SGP4 satellites | HTTP 200, 11 sats, 0 flights (2137 ms) | **PASS** |
| TC-GEO-06 | Concurrent Global Telemetry | Live telemetry at Sydney | `lat=-33.8688, lng=151.2093` | HTTP 200 + SGP4 satellites | HTTP 200, 11 sats, 35 flights (2138 ms) | **PASS** |
| TC-GEO-07 | Concurrent Global Telemetry | Live telemetry at New York | `lat=40.7128, lng=-74.006` | HTTP 200 + SGP4 satellites | HTTP 200, 11 sats, 35 flights (2209 ms) | **PASS** |
| TC-GEO-08 | Concurrent Global Telemetry | Live telemetry at Out-of-range Latitude | `lat=95.0, lng=0.0` | HTTP 400 | HTTP 400 (2064 ms) | **PASS** |
| TC-GEO-09 | Concurrent Global Telemetry | Live telemetry at Non-numeric Coordinate | `lat=abc, lng=73.85` | HTTP 400 | HTTP 400 (2069 ms) | **PASS** |
| TC-UI-01 | Playwright UI Auth | Unauthenticated visit to /dashboard | `GET /dashboard (signed out)` | Redirect to https://www.antrikshos.xyz/ | Landed on https://www.antrikshos.xyz/ (7076 ms) | **PASS** |
| TC-UI-02 | Playwright UI Auth | Unauthenticated visit to /cloud-removal | `GET /cloud-removal (signed out)` | Redirect to https://www.antrikshos.xyz/ | Landed on https://www.antrikshos.xyz/ (2204 ms) | **PASS** |
| TC-UI-03 | Playwright UI Auth | Unauthenticated visit to /profile | `GET /profile (signed out)` | Redirect to https://www.antrikshos.xyz/ | Landed on https://www.antrikshos.xyz/ (2106 ms) | **PASS** |
| TC-UI-04 | Playwright UI Auth | Unauthenticated visit to /settings | `GET /settings (signed out)` | Redirect to https://www.antrikshos.xyz/ | Landed on https://www.antrikshos.xyz/ (2124 ms) | **PASS** |
| TC-UI-05 | Playwright UI Auth | Wrong credentials login rejection | `wrong.user@antrikshos.invalid / WrongPass@1234` | Banner 'Invalid email or password.' and stay on / | Banner=True, url=https://www.antrikshos.xyz/ (3441 ms) | **PASS** |
| TC-UI-06 | Playwright UI Auth | Registration blocks weak <8-char password | `password='short1' on /register` | HTML5 validity false, stays on /register | checkValidity=False, url=https://www.antrikshos.xyz/register (2096 ms) | **PASS** |
| TC-BE-01 | Backend Unit (test_concurrency_and_regions) | analyze land fallback and empty ocean 404 | `test_concurrency_and_regions.ConcurrencyAndRegionTests.test_analyze_land_fallback_and_empty_ocean_404` | Pass without errors | PASS (2 ms) | **PASS** |
| TC-BE-02 | Backend Unit (test_concurrency_and_regions) | fetch 3d glo30 fallback flat guard and ocean 404 | `test_concurrency_and_regions.ConcurrencyAndRegionTests.test_fetch_3d_glo30_fallback_flat_guard_and_ocean_404` | Pass without errors | PASS (1 ms) | **PASS** |
| TC-BE-03 | Backend Unit (test_concurrency_and_regions) | fetch live forwards satellite capture dates | `test_concurrency_and_regions.ConcurrencyAndRegionTests.test_fetch_live_forwards_satellite_capture_dates` | Pass without errors | PASS (26 ms) | **PASS** |
| TC-BE-04 | Backend Unit (test_concurrency_and_regions) | laplacian pyramid blend preserves clear region and bounds | `test_concurrency_and_regions.ConcurrencyAndRegionTests.test_laplacian_pyramid_blend_preserves_clear_region_and_bounds` | Pass without errors | PASS (15 ms) | **PASS** |
| TC-BE-05 | Backend Unit (test_concurrency_and_regions) | rate limiter concurrent burst enforces exact cap | `test_concurrency_and_regions.ConcurrencyAndRegionTests.test_rate_limiter_concurrent_burst_enforces_exact_cap` | Pass without errors | PASS (8 ms) | **PASS** |
| TC-BE-06 | Backend Unit (test_concurrency_and_regions) | request validation bounds including equator | `test_concurrency_and_regions.ConcurrencyAndRegionTests.test_request_validation_bounds_including_equator` | Pass without errors | PASS (27 ms) | **PASS** |
| TC-BE-07 | Backend Unit (test_concurrency_and_regions) | season aligned fusion reduces cloud error and stays bounded | `test_concurrency_and_regions.ConcurrencyAndRegionTests.test_season_aligned_fusion_reduces_cloud_error_and_stays_bounded` | Pass without errors | PASS (367 ms) | **PASS** |
| TC-BE-08 | Backend Unit (test_concurrency_and_regions) | simultaneous global fetch live semaphore bound | `test_concurrency_and_regions.ConcurrencyAndRegionTests.test_simultaneous_global_fetch_live_semaphore_bound` | Pass without errors | PASS (301 ms) | **PASS** |
| TC-BE-09 | Backend Unit (test_concurrency_and_regions) | unauthenticated and forged jwt rejected all endpoints | `test_concurrency_and_regions.ConcurrencyAndRegionTests.test_unauthenticated_and_forged_jwt_rejected_all_endpoints` | Pass without errors | PASS (211 ms) | **PASS** |
| TC-BE-10 | Backend Unit (test_concurrency_and_regions) | upscaler aspect preserving cap | `test_concurrency_and_regions.ConcurrencyAndRegionTests.test_upscaler_aspect_preserving_cap` | Pass without errors | PASS (723 ms) | **PASS** |
| TC-BE-11 | Backend Unit (test_security) | analyze land does not fabricate on backend error | `test_security.SecurityTests.test_analyze_land_does_not_fabricate_on_backend_error` | Pass without errors | PASS (84 ms) | **PASS** |
| TC-BE-12 | Backend Unit (test_security) | analyze land forwards radius m | `test_security.SecurityTests.test_analyze_land_forwards_radius_m` | Pass without errors | PASS (8 ms) | **PASS** |
| TC-BE-13 | Backend Unit (test_security) | coordinate and date bounds validation | `test_security.SecurityTests.test_coordinate_and_date_bounds_validation` | Pass without errors | PASS (41 ms) | **PASS** |
| TC-BE-14 | Backend Unit (test_security) | cors allows trusted origin and blocks untrusted | `test_security.SecurityTests.test_cors_allows_trusted_origin_and_blocks_untrusted` | Pass without errors | PASS (9 ms) | **PASS** |
| TC-BE-15 | Backend Unit (test_security) | fetch live forwards radius m | `test_security.SecurityTests.test_fetch_live_forwards_radius_m` | Pass without errors | PASS (9 ms) | **PASS** |
| TC-BE-16 | Backend Unit (test_security) | fetch safe image bytes validates png data uri | `test_security.SecurityTests.test_fetch_safe_image_bytes_validates_png_data_uri` | Pass without errors | PASS (2 ms) | **PASS** |
| TC-BE-17 | Backend Unit (test_security) | health and root public with security headers | `test_security.SecurityTests.test_health_and_root_public_with_security_headers` | Pass without errors | PASS (12 ms) | **PASS** |
| TC-BE-18 | Backend Unit (test_security) | oversized content length rejected by middleware | `test_security.SecurityTests.test_oversized_content_length_rejected_by_middleware` | Pass without errors | PASS (4 ms) | **PASS** |
| TC-BE-19 | Backend Unit (test_security) | oversized data image rejected | `test_security.SecurityTests.test_oversized_data_image_rejected` | Pass without errors | PASS (0 ms) | **PASS** |
| TC-BE-20 | Backend Unit (test_security) | protected endpoints reject unauthenticated requests | `test_security.SecurityTests.test_protected_endpoints_reject_unauthenticated_requests` | Pass without errors | PASS (27 ms) | **PASS** |
| TC-BE-21 | Backend Unit (test_security) | rate limiter enforces window | `test_security.SecurityTests.test_rate_limiter_enforces_window` | Pass without errors | PASS (0 ms) | **PASS** |
| TC-BE-22 | Backend Unit (test_security) | ssrf urls and svg data uris rejected | `test_security.SecurityTests.test_ssrf_urls_and_svg_data_uris_rejected` | Pass without errors | PASS (66 ms) | **PASS** |
| TC-BE-23 | Backend Unit (test_security) | verify raw token public cert fallback rejects bad and accepts verified | `test_security.SecurityTests.test_verify_raw_token_public_cert_fallback_rejects_bad_and_accepts_verified` | Pass without errors | PASS (580 ms) | **PASS** |
| TC-FE-01 | Frontend Static & Build | Frontend ESLint check | `npm run lint` | Exit code 0 | Exit code 0 (32842 ms) | **PASS** |
| TC-FE-02 | Frontend Static & Build | Next.js production build | `npm run build` | Exit code 0 | Exit code 0 (31689 ms) | **PASS** |

## Reproduce Locally

```powershell
python tests/generate_test_report.py
```
