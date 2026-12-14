# ANTARIKSH-OS (AETHER-SAR) Dependency Guide

This document lists the dependencies across the two active components of the project: the **AETHER-SAR** Python backend and the **Next.js** Web Command Console.

---

## 1. AETHER-SAR Backend (Python)
PyTorch + FastAPI backend for SAR-optical cloud removal, uncertainty mapping, and Google Earth Engine data retrieval.

```powershell
cd aether-sar/backend
python -m venv .venv
.\.venv\Scripts\activate
pip install -r requirements.txt
```

**Key Dependencies (`aether-sar/backend/requirements.txt`):**
- `torch`, `torchvision`, `onnxruntime`, `einops`, `timm`, `transformers`: Deep learning inference for the Prithvi ViT / Dual-Head U-Net models.
- `fastapi`, `uvicorn[standard]`, `pydantic`, `pydantic-settings`: REST API server and configuration management.
- `earthengine-api`: Connects to Google Earth Engine to pull Sentinel-1 SAR, Sentinel-2 optical, and NASA NASADEM elevation data.
- `firebase-admin`, `cloudinary`, `httpx`, `Pillow`, `numpy`, `scipy`: Auth/logging, image handling, and cloud media storage.

---

## 2. Frontend Web Console (Next.js / React)
Web dashboard for map coordinate selection, cloud-removal comparison, land-cover analytics, and 3D terrain rendering.

```powershell
cd frontend
npm install
```

**Key Dependencies (`frontend/package.json`):**
- `next` (`16.3.4`), `react` (`19.2.8`), `react-dom`: Core web application framework.
- `leaflet`, `react-leaflet`: Interactive 2D satellite coordinate map (`AetherMap`).
- `three`, `@react-three/fiber`, `@react-three/drei`: Interactive WebGL 3D terrain viewer (`Terrain3D`).
- `firebase`: Client authentication and Firestore operator role profiles.
- `cobe`, `framer-motion`, `lucide-react`, `recharts`, `tailwindcss`: Overview globe, animations, UI icons, and styling.
