# ANTARIKSH-OS (AETHER-SAR): System & Deployment Architecture

ANTARIKSH-OS is focused on **AETHER-SAR**, a radar-guided optical cloud removal and Earth observation analysis platform built with a **FastAPI + PyTorch** backend and a **Next.js** web command console.

---

## 1. High-Level Architecture

```text
[Next.js Web Console :3000]  ──HTTP/REST──▶  [FastAPI Backend :8000]
   │                                            │
   ├── Firebase Auth & Roles                    ├── Google Earth Engine (S1 SAR, S2 Optical, NASADEM)
   ├── Leaflet Map + Three.js 3D Terrain        ├── PyTorch / ONNX Inference (Prithvi ViT / Dual-Head U-Net)
   └── Offline SVG Fallbacks                    └── Cloudinary CDN (Output Image Hosting)
```

---

## 2. Core AI & Inference Engine (`aether-sar/backend`)
* **Backbone & Models:**
  * **Prithvi ViT Encoder + Convolutional Decoder** (`PrithviCloudRemover` in `app/services/inference_service.py` and `app/models/prithvi_mae.py`) using fine-tuned checkpoint `weights/prithvi_pune_finetuned.pt`.
  * **Dual-Head U-Net** (`DualHeadUNet` and `AetherSARLoss` in `app/models/aether_sar_model.py`, trained via `train.py` on `SEN12MS-CR`), with ONNX export support (`scripts/export_onnx.py`) and optional super-resolution upscaling (`models/upscaler.py`).
* **Execution:** Runs locally on CPU or CUDA via PyTorch / ONNX Runtime (`.venv`). When trained Prithvi weights are unavailable, `inference_service.py` falls back to a deterministic SAR-optical fusion mock.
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
* **Firebase:** Client-side authentication and operator role lookup (`users` collection in Firestore).
* **Cloudinary CDN:** Stores generated `cloud_free.png` and `uncertainty.png` outputs returned as URLs to the frontend.

---

## 5. Web Command Console (`frontend`, `Port 3000`)
* **Stack:** Next.js 16 (App Router), React 19, Tailwind CSS v4, Leaflet / React Leaflet (`AetherMap`), Three.js / React Three Fiber (`Terrain3D`), `cobe`, and `lucide-react`.
* **Routes:** `/`, `/register`, `/dashboard`, `/cloud-removal`, `/profile`, `/settings`.
