# ANTARIKSH-OS — AETHER-SAR

ANTARIKSH-OS (**AETHER-SAR**) is an Earth observation platform performing radar-guided optical cloud removal with epistemic uncertainty mapping, NDVI/NDWI land-cover classification, and NASA SRTM 3D terrain reconstruction.

## Core Architecture

| Component | Description | Port |
|--------|-------------|------|
| [**AETHER-SAR Backend**](./aether-sar/) | Sentinel-1 SAR + Sentinel-2 optical cloud removal with Prithvi ViT / Dual-Head U-Net, epistemic uncertainty heatmaps, GEE land classification, and NASADEM 3D heightmaps. | `8000` |
| [**Web Command Console**](./frontend/) | Next.js dashboard for coordinate selection, SAR/optical comparisons, 3D terrain visualization, and land-cover analytics. | `3000` |

### Technology Stack
- **AI / Deep Learning:** PyTorch + ONNX Runtime (NASA/IBM Prithvi ViT & Dual-Head U-Net trained on SEN12MS-CR)
- **Satellite & Terrain Data:** Google Earth Engine (`COPERNICUS/S1_GRD`, `COPERNICUS/S2_SR_HARMONIZED`, `NASA/NASADEM_HGT/001`)
- **Backend API:** Python FastAPI + Uvicorn
- **Frontend Console:** Next.js 16, React 19, Tailwind CSS v4, Three.js / React Three Fiber, Leaflet
- **Auth & Storage:** Firebase Auth + Firestore, Cloudinary CDN

### Primary Base Paper
D. Szwarcman *et al.*, *"Prithvi-EO-2.0: A Versatile Multitemporal Foundation Model for Earth Observation Applications"*, *IEEE Transactions on Geoscience and Remote Sensing*, vol. 64, pp. 1–20, 2026, doi: [10.1109/TGRS.2025.3642610](https://doi.org/10.1109/TGRS.2025.3642610).

### Running Locally
See [Run.md](./Run.md) for prerequisites and step-by-step instructions:

1. **AETHER-SAR Backend:** `cd aether-sar/backend && .\.venv\Scripts\activate && python local_api.py` (Port `8000`)
2. **Web Command Console:** `cd frontend && npm run dev` (Port `3000`)

Open `http://localhost:3000` to access the console (and `http://localhost:8000/docs` for Swagger API docs).

For full system details, see [deployment_architecture.md](./deployment_architecture.md) and [dependencies.md](./dependencies.md).
