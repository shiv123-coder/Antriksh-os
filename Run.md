# How to Run ANTARIKSH-OS (AETHER-SAR) Locally

To run the integrated platform locally, complete the one-time setup below and start the **AETHER-SAR backend** and the **Next.js Web Command Console** in two separate terminals.

---

### Step 1: Credentials & Cloud Setup

1. **Firebase (Auth & Firestore Roles):**
   - Save your Firebase service account JSON key as `firebase-service-account.json` in `aether-sar/backend/`.
   - Ensure `frontend/.env.local` contains your `NEXT_PUBLIC_FIREBASE_*` keys.
2. **Google Earth Engine (Live Sentinel-1/2 & NASADEM 3D Terrain):**
   - Enable the **Earth Engine API** in Google Cloud Console and register your GCP project for Earth Engine (Community/Noncommercial or Commercial tier).
   - Create/enable a Service Account JSON key and save it as `gee-service-account.json` in `aether-sar/backend/`.
   - In **Google Cloud Console → IAM & Admin → IAM**, grant the service account both roles:
     - **Earth Engine Resource Writer** (`roles/earthengine.writer`)
     - **Service Usage Consumer** (`roles/serviceusage.serviceUsageConsumer`)
3. **Cloudinary (Output Image Storage):**
   - Configure `CLOUDINARY_URL` in `aether-sar/backend/.env`.

*(Note: Credential files and `.env` files are ignored by `.gitignore`.)*

---

### Step 2: Install Dependencies (First Time Only)

**Backend (`aether-sar/backend`):**
```powershell
cd aether-sar/backend
python -m venv .venv
.\.venv\Scripts\activate
pip install -r requirements.txt
```

**Frontend (`frontend`):**
```powershell
cd frontend
npm install
```

---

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

#### Quick Launch (Windows PowerShell — Single Command from Root)
```powershell
Start-Process powershell -ArgumentList "-NoExit -Command `"cd aether-sar/backend; .\.venv\Scripts\python.exe local_api.py`""
Start-Process powershell -ArgumentList "-NoExit -Command `"cd frontend; npm run dev`""
```

---

### Step 4: Verify & Test the App

- **Web Dashboard:** [http://localhost:3000](http://localhost:3000)
- **Aether-SAR Root Status:** [http://localhost:8000](http://localhost:8000)
- **Aether-SAR Swagger UI:** [http://localhost:8000/docs](http://localhost:8000/docs)
- **Health Check:** [http://localhost:8000/api/health](http://localhost:8000/api/health)

1. Open `http://localhost:3000` and sign in (or create an account on `/register`).
2. Open **Cloud removal** (`/cloud-removal`), select coordinates on the map (e.g., Pune `18.5204, 73.8567`) or switch to **Image pair** for custom URLs, and click **Fetch and remove clouds**.
3. Confirm the status reads `model (live fetch)` and inspect the **SAR VV input**, **Optical input**, **Cloud-free output**, **Epistemic uncertainty** map, **NASA SRTM DEM** 3D mesh, and **NDVI + NDWI** land-cover percentages.
