# How to Run ANTARIKSH-OS (AETHER-SAR) Locally

To run the integrated platform locally, start the **AETHER-SAR backend** and the **Next.js Web Command Console** in two separate terminals.

---

### Prerequisites: Credentials

1. **Firebase (Auth & Prediction Logging):**
   Save your Firebase service account JSON key as `firebase-service-account.json` in `aether-sar/backend/`.
2. **Google Earth Engine (Live Sentinel-1/2 & SRTM 3D Terrain):**
   Save your GEE service account JSON key as `gee-service-account.json` in `aether-sar/backend/`.

*(Note: Credential files are ignored by `.gitignore`.)*

---

### Terminal 1: AETHER-SAR Backend (Port 8000)
Runs the SAR radar cloud-removal AI, land-cover analysis, and 3D terrain API.
```powershell
cd aether-sar/backend
.\.venv\Scripts\activate
python local_api.py
```

### Terminal 2: Web Command Console (Port 3000)
Runs the Next.js React frontend dashboard.
```powershell
cd frontend
npm install
npm run dev
```

---

### Endpoints
- **Web Dashboard:** [http://localhost:3000](http://localhost:3000)
- **Aether-SAR Swagger UI:** [http://localhost:8000/docs](http://localhost:8000/docs)
- **Health Check:** [http://localhost:8000/api/health](http://localhost:8000/api/health)
