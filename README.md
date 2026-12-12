# ANTARIKSH-OS — AETHER-SAR

ANTARIKSH-OS (**AETHER-SAR**): An AI-driven multi-sensor Earth observation platform performing radar-guided optical cloud removal with epistemic uncertainty mapping, NDVI/NDWI land-cover segmentation, and NASA SRTM 3D terrain reconstruction.

## Core Architecture

| Component | Description | Port |
|--------|-------------|------|
| [**AETHER-SAR Backend**](./aether-sar/) | Sentinel-1 SAR + Sentinel-2 optical cloud removal with Prithvi ViT / Dual-Head U-Net, epistemic uncertainty heatmaps, GEE land classification, and SRTM 3D DEM export. | `8000` |
| [**WEB COMMAND CONSOLE**](./frontend/) | Next.js dashboard for live coordinate fetching, SAR/optical comparisons, 3D terrain visualization, and land-cover analytics. | `3000` |

### Technology Stack
- **AI / Deep Learning:** PyTorch + ONNX Runtime (NASA Prithvi ViT / Dual-Head U-Net on SEN12MS-CR)
- **Satellite & Terrain Data:** Google Earth Engine (`COPERNICUS/S1_GRD`, `COPERNICUS/S2_SR_HARMONIZED`, `NASA/NASADEM_HGT/001`)
- **Backend API:** Python FastAPI
- **Frontend Dashboard:** Next.js 16, React 19, Tailwind CSS, Three.js / React Three Fiber, Leaflet
- **Auth & Storage:** Firebase Auth + Firestore, Cloudinary CDN

### Running Locally

1. **Aether-SAR Backend:** `cd aether-sar/backend && .\.venv\Scripts\activate && python local_api.py` (Port `8000`)
2. **Web Command Console:** `cd frontend && npm run dev` (Port `3000`)

Open `http://localhost:3000` to access the console.
