# ANTARIKSH-OS — AETHER-SAR

![ANTARIKSH-OS AETHER-SAR — Sentinel-1 SAR, Cloudy Sentinel-2 Optical, DualHeadUNet ONNX Cloud-Free Output, and Epistemic Uncertainty](docs/aether-sar-preview.png)

ANTARIKSH-OS (**AETHER-SAR**) is an Earth observation platform performing radar-guided optical cloud removal with epistemic uncertainty mapping, NDVI/NDWI land-cover classification, and NASA SRTM 3D terrain reconstruction.

## Live Production Deployment (`₹0` Cloud Stack)

| Service | Host | Live URL |
|---|---|---|
| **Web Command Console** | Vercel Hobby + Custom Domain | [https://www.antrikshos.xyz](https://www.antrikshos.xyz) *(fallback: [antriksh-os.vercel.app](https://antriksh-os.vercel.app))* |
| **AETHER-SAR API Backend** | Render Free (`512 MB`, ONNX Runtime) | [https://antriksh-os-api.onrender.com](https://antriksh-os-api.onrender.com) *([/docs](https://antriksh-os-api.onrender.com/docs), [/api/health](https://antriksh-os-api.onrender.com/api/health))* |

## Core Architecture

| Component | Description | Port (Local) |
|--------|-------------|------|
| [**AETHER-SAR Backend**](./aether-sar/) | Sentinel-1 SAR + Sentinel-2 optical cloud removal (`DualHeadUNet` via ONNX Runtime `aether_sar.onnx` / PyTorch fallback), epistemic uncertainty heatmaps, GEE land classification, and NASADEM 3D heightmaps. | `8000` |
| [**Web Command Console**](./frontend/) | Next.js dashboard for coordinate selection, SAR/optical comparisons, 3D terrain visualization, and land-cover analytics. | `3000` |

### Technology Stack
- **AI / Deep Learning:** `DualHeadUNet` (`weights/aether_sar.onnx`, `29.38 MB`) via ONNX Runtime CPU (`requirements-prod.txt`) in cloud production + PyTorch (`weights/aether_sar.pth`) for training & local export
- **Satellite & Terrain Data:** Google Earth Engine (`COPERNICUS/S1_GRD`, `COPERNICUS/S2_SR_HARMONIZED`, `NASA/NASADEM_HGT/001`)
- **Backend API:** Python FastAPI + Uvicorn (`aether-sar/backend/local_api.py`)
- **Frontend Console:** Next.js 16, React 19, Tailwind CSS v4, Three.js / React Three Fiber, Leaflet, `cobe`
- **Auth & Storage:** Firebase Auth (`localStorage` persistence) + Firestore, Cloudinary CDN (with inline PNG fallback)

### Primary Base Paper
D. Szwarcman *et al.*, *"Prithvi-EO-2.0: A Versatile Multitemporal Foundation Model for Earth Observation Applications"*, *IEEE Transactions on Geoscience and Remote Sensing*, vol. 64, pp. 1–20, 2026, doi: [10.1109/TGRS.2025.3642610](https://doi.org/10.1109/TGRS.2025.3642610).

### Running Locally & Deploying
See [Run.md](./Run.md) for local startup, Render + Vercel deployment steps, and environment variables:

1. **AETHER-SAR Backend:** `cd aether-sar/backend && .\.venv\Scripts\activate && python local_api.py` (Port `8000`)
2. **Web Command Console:** `cd frontend && npm run dev` (Port `3000`)

Open `http://localhost:3000` locally (or [https://www.antrikshos.xyz](https://www.antrikshos.xyz) in production). For full system details, see [deployment_architecture.md](./deployment_architecture.md) and [dependencies.md](./dependencies.md).
