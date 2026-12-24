# ANTARIKSH-OS (AETHER-SAR) Dependency Guide

This document lists dependencies for cloud production, local training/development, and the Next.js Web Command Console.

---

## 1. Production Cloud Backend (`aether-sar/backend/requirements-prod.txt`)
Lean Python `3.11.8` runtime designed to fit comfortably inside Render Free (`512 MB RAM`, `0.1 vCPU`) and lightweight Docker containers by running exported **`aether_sar.onnx`** (`29.38 MB`) without installing PyTorch (~171 MB working set / ~345 MB peak at `MAX_INFER_DIM=256`).

- `onnxruntime`: CPU inference runtime for `DualHeadUNet` (`weights/aether_sar.onnx`, arena disabled to minimize peak RSS).
- `fastapi`, `uvicorn[standard]`, `pydantic`, `pydantic-settings`, `python-multipart`: REST server and env/config binding (`GEE_CREDENTIALS_JSON`, `PORT`, `MAX_INFER_DIM`).
- `earthengine-api`: Live Sentinel-1 (`VV`/`VH`), Sentinel-2 (`B4`/`B3`/`B2`/`B8`), and NASA `NASADEM` retrieval.
- `Pillow`, `numpy`, `httpx`: Image downloading, float32 bilinear resampling, and PIL/NumPy 4x upscaling (`models/upscaler.py`).
- `cloudinary`, `firebase-admin`, `python-dotenv`: Cloud media storage (with inline PNG base64 fallback) and Firebase Admin helpers.

---

## 2. Full Local Training & Export (`aether-sar/backend/requirements.txt`)
Includes everything in `requirements-prod.txt` plus local model training and ONNX conversion libraries:

```powershell
cd aether-sar/backend
python -m venv .venv
.\.venv\Scripts\activate
pip install -r requirements.txt
```

- `torch`, `torchvision`, `einops`, `timm`, `transformers`, `scipy`, `gradio`: Training (`train.py`), evaluation, and local PyTorch checkpoint loading (`weights/aether_sar.pth`).
- `onnx`: Required only locally when re-exporting `DualHeadUNet` weights via `python -m scripts.export_onnx` (whitelisted in Git as `!backend/weights/aether_sar.onnx` in `aether-sar/.gitignore`).

---

## 3. Frontend Web Console (`frontend/package.json`)
```powershell
cd frontend
npm install
```

- `next` (`16.3.4`), `react` (`19.2.8`), `react-dom`: App Router frontend deployed on Vercel (`Root Directory: frontend`).
- `leaflet`, `react-leaflet` (`5.0.0`): Interactive coordinate map (`AetherMap`).
- `three` (`^0.186.0`), `@react-three/fiber` (`^9.7.0`), `@react-three/drei` (`^10.7.8`): WebGL 3D SRTM terrain viewer (`Terrain3D`).
- `firebase` (`^12.18.0`): Client authentication (`browserLocalPersistence` in `src/lib/firebase.ts` so auth persists even if browser IndexedDB fails) and Firestore operator role profiles.
- `cobe`, `framer-motion`, `lucide-react`, `recharts`, `tailwindcss`: Globe visualization, UI components, charts, and styling.
- **Public Env Variable:** `NEXT_PUBLIC_AETHER_API_URL` (`https://antriksh-os-api.onrender.com` in production, defaults to `http://localhost:8000` locally).
