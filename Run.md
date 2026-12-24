# How to Run & Deploy ANTARIKSH-OS (AETHER-SAR)

---

## Part 1: Live Production Deployment (`₹0` Cloud Stack)

* **Web Console:** [https://www.antrikshos.xyz](https://www.antrikshos.xyz) *(or [https://antriksh-os.vercel.app](https://antriksh-os.vercel.app))*
* **Backend API:** [https://antriksh-os-api.onrender.com](https://antriksh-os-api.onrender.com) *([/api/health](https://antriksh-os-api.onrender.com/api/health))*

### A. Backend on Render Free (`render.yaml` / `aether-sar/backend`)
1. Create a Python **Web Service** (or Blueprint from `render.yaml`) connected to `main`:
   - **Root Directory:** `aether-sar/backend`
   - **Build Command:** `pip install -r requirements-prod.txt`
   - **Start Command:** `uvicorn local_api:app --host 0.0.0.0 --port $PORT`
   - **Plan:** `Free` (`$0/month`, `512 MB RAM`)
2. Set **Environment Variables**:
   - `PYTHON_VERSION` = `3.11.8`
   - `MODEL_WEIGHTS_PATH` = `./weights/aether_sar.onnx`
   - `MAX_INFER_DIM` = `256`
   - `GEE_CREDENTIALS_JSON` = single-line JSON contents of `gee-service-account.json`
   - `CLOUDINARY_URL` = `cloudinary://<api_key>:<api_secret>@<cloud_name>` *(no quotes)*

### B. Frontend on Vercel (`frontend`) & Custom Domain (`antrikshos.xyz`)
1. Import repository in Vercel with **Root Directory** = `frontend` (`Next.js`).
2. Add Environment Variable:
   - `NEXT_PUBLIC_AETHER_API_URL` = `https://antriksh-os-api.onrender.com` *(no trailing `/`)*
3. Under **Settings $\rightarrow$ Domains**, add `antrikshos.xyz` and `www.antrikshos.xyz` (DNS on registrar: `A @ -> 216.198.79.1`, `CNAME www -> f4979a7718cd0871.vercel-dns-017.com`).
4. Under **Firebase Console (`antriksh-os`) $\rightarrow$ Authentication $\rightarrow$ Settings $\rightarrow$ Authorized domains**, ensure `antrikshos.xyz`, `www.antrikshos.xyz`, and `antriksh-os.vercel.app` are added.

> **Demo Tip:** Render Free spins down after 15 minutes of inactivity. Open `/cloud-removal` ~45s before presenting until the status badge changes from `Waking cloud backend...` to `Backend ready`.

---

## Part 2: Running Locally (Development)

### Step 1: Credentials & Cloud Setup
1. **Firebase:** Save your service account JSON (if using admin endpoints) and ensure `frontend/.env.local` has your `NEXT_PUBLIC_FIREBASE_*` keys (defaults are also configured in `frontend/src/lib/firebase.ts`).
2. **Google Earth Engine:**
   - Enable the **Earth Engine API** in Google Cloud Console and register the project.
   - Save your Service Account JSON key as `aether-sar/backend/gee-service-account.json`.
   - Grant the service account `Earth Engine Resource Writer` and `Service Usage Consumer` in IAM.
3. **Cloudinary:** Configure `CLOUDINARY_URL` in `aether-sar/backend/.env` (optional locally; falls back to inline PNG data URIs if omitted).

*(Secret `.json` keys, `.env` files, `.pth`/`.pt` checkpoints, and `data/` are excluded by `.gitignore`.)*

### Step 2: Install Dependencies (First Time Only)

**Backend (`aether-sar/backend`):**
```powershell
cd aether-sar/backend
python -m venv .venv
.\.venv\Scripts\activate
pip install -r requirements-prod.txt   # Or requirements.txt for full PyTorch + training
```

**Frontend (`frontend`):**
```powershell
cd frontend
npm install
```

### Step 3: Run Both Services

**Terminal 1 — AETHER-SAR Backend (Port 8000):**
```powershell
cd aether-sar/backend
.\.venv\Scripts\activate
python local_api.py
```

**Terminal 2 — Web Command Console (Port 3000):**
```powershell
cd frontend
npm run dev
```

*(Optional: If you retrain `weights/aether_sar.pth` in PyTorch, re-export the ONNX model locally with `python -m scripts.export_onnx` after installing `onnx`.)*

### Step 4: Verify
- **Web Dashboard:** [http://localhost:3000](http://localhost:3000)
- **Aether-SAR API Root / Health / Docs:** [http://localhost:8000](http://localhost:8000) | [/api/health](http://localhost:8000/api/health) | [/docs](http://localhost:8000/docs)
- Open **Cloud removal** (`/cloud-removal`), pick coordinates (e.g., Pune `18.5204, 73.8567`), wait for `Backend ready`, and click **Fetch and remove clouds**. Confirm `mode` reads `model (live fetch)`.
