# ANTARIKSH-OS (AETHER-SAR): System & Deployment Architecture

ANTARIKSH-OS is focused on **AETHER-SAR**, a radar-guided optical cloud removal and Earth observation analysis platform built with a **FastAPI + PyTorch** backend and a **Next.js** web command console.

---

## 1. High-Level Architecture

```text
[Next.js Web Console (antrikshos.xyz / :3000)]  ──HTTP/REST──▶  [FastAPI Backend (Render / :8000)]
   │                                                              │
   ├── Firebase Auth & Roles                                      ├── Google Earth Engine (S1 SAR, S2 Optical, NASADEM)
   ├── Leaflet Map + Three.js 3D Terrain                          ├── ONNX Runtime (`aether_sar.onnx`, Dual-Head U-Net)
   └── Offline SVG Fallbacks                                      └── Cloudinary CDN (Output Image Hosting)
```

---

## 2. Core AI & Inference Engine (`aether-sar/backend`)
* **Production Model (`ONNX Runtime`):** `DualHeadUNet` exported to `weights/aether_sar.onnx` (`29.38 MB`, dynamic `H x W` up to `512x512`), run via `onnxruntime` CPU provider (`requirements-prod.txt`) so cloud inference runs cleanly under `512 MB RAM` (Render Free) or lightweight containers (Docker / Azure).
* **Training & Local Fallback (`PyTorch`):** `DualHeadUNet` and `AetherSARLoss` in `app/models/aether_sar_model.py` (`train.py` on `SEN12MS-CR`), with ONNX export support (`scripts/export_onnx.py`) and PIL/NumPy 4x upscaling (`models/upscaler.py`). If ONNX weights are missing locally, `inference_service.py` optionally loads PyTorch `weights/aether_sar.pth` or falls back to deterministic SAR-optical fusion.
* **Primary Base Paper:** D. Szwarcman *et al.*, *"Prithvi-EO-2.0: A Versatile Multitemporal Foundation Model for Earth Observation Applications"*, *IEEE Transactions on Geoscience and Remote Sensing*, vol. 64, pp. 1–20, 2026, doi: `10.1109/TGRS.2025.3642610`.

---

## 3. Backend Microservice (`Port 8000`)
* **Framework:** Python FastAPI + Uvicorn (`aether-sar/backend/local_api.py`).
* **Earth Observation Data (Google Earth Engine):**
  * `COPERNICUS/S1_GRD` — Sentinel-1 C-band VV SAR backscatter (penetrates clouds).
  * `COPERNICUS/S2_SR_HARMONIZED` — Sentinel-2 optical RGB and NIR/Green bands for NDVI/NDWI land-cover classification.
  * `NASA/NASADEM_HGT/001` — 30 m Digital Elevation Model normalized into 512x512 heightmaps.
* **Endpoints:**
  * `GET /api/health` — Backend readiness probe.
  * `POST /api/fetch_live` — Pulls live Sentinel-1/2 imagery via GEE and runs cloud-removal inference.
  * `POST /api/predict` — Runs inference on a user-supplied SAR + cloudy optical image pair.
  * `POST /api/analyze_land` — Computes Farmland, Urban, Water, and Dense Forest percentages plus an NDVI/NDWI overlay.
  * `POST /api/fetch_3d` — Returns a normalized NASADEM heightmap and min/max elevation bounds.
  * `POST /api/enhance` — Upscales a reconstructed output image.

---

## 4. Persistence & Media Storage
* **Firebase:** Client-side authentication configured with `browserLocalPersistence` (`localStorage` + `sessionStorage` + memory fallback in `frontend/src/lib/firebase.ts`) to prevent `app/idb-set` IndexedDB dropouts, paired with Firestore operator role lookup (`users/{uid}`) and Authorized Domains (`antrikshos.xyz`, `www.antrikshos.xyz`, `antriksh-os.vercel.app`, `localhost`).
* **Cloudinary CDN:** Stores generated `cloud_free.png` and `uncertainty.png` outputs returned as URLs to the frontend (falls back to inline base64 PNG data URIs in `firebase_service.py` if `CLOUDINARY_URL` is absent or malformed).

---

## 5. Web Command Console (`frontend`, `Port 3000`)
* **Stack:** Next.js 16 (App Router), React 19, Tailwind CSS v4, Leaflet / React Leaflet (`AetherMap`), Three.js / React Three Fiber (`Terrain3D`), `cobe`, and `lucide-react`.
* **Routes:** `/`, `/register`, `/dashboard`, `/cloud-removal`, `/profile`, `/settings`.
* **Cold-Start Warmup:** `/cloud-removal` (`page.tsx`) pings `GET ${NEXT_PUBLIC_AETHER_API_URL}/api/health` on mount and shows live status (`Connecting backend...` / `Waking cloud backend...` / `Backend ready` / `Local preview mode`) while Render Free spins up.

---

## 6. Cloud Production Topology (`₹0` / Zero-Card Stack)
* **Frontend (Vercel Hobby):** Root Directory `frontend`, `NEXT_PUBLIC_AETHER_API_URL=https://antriksh-os-api.onrender.com`, served at **`https://www.antrikshos.xyz`** (`antrikshos.xyz` 308 redirect, fallback **`https://antriksh-os.vercel.app`**).
* **Custom DNS (`gen.xyz`):** Default nameservers (`ns-usa.topdns.com`, `ns-uk.topdns.com`, `ns-canada.topdns.com`) with `A (@) -> 216.198.79.1` and `CNAME (www) -> f4979a7718cd0871.vercel-dns-017.com`.
* **Backend (Render Free via `render.yaml`):** `https://antriksh-os-api.onrender.com` (`plan: free`, `512 MB RAM`, Python `3.11.8`, `MAX_INFER_DIM=256`, GEE auth via `GEE_CREDENTIALS_JSON`, zero-PyTorch `requirements-prod.txt`). Sleeps after 15 min idle (~30–45s wake-up).
* **Portable Container (`aether-sar/backend/Dockerfile`):** `python:3.11-slim` image copying only `app/`, `models/`, `local_api.py`, and `weights/aether_sar.onnx` (protected by `.dockerignore`) for easy migration to Azure Container Apps, Cloud Run, or any Docker host.
