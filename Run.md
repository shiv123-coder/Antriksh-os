# How to Run ANTARIKSH-OS Locally

To test the entire integrated pipeline on your own machine, you must run all four microservices simultaneously. You will need to open **4 separate terminal windows**.

---

### Prerequisites: Credentials

**1. Firebase (Real-time Notifications):**
1. Go to Firebase Console -> Project Settings -> Service Accounts.
2. Click "Generate New Private Key" and save as `firebase-service-account.json` in the root `Antriksh-os` directory.

**2. Google Earth Engine (Land Analysis & 3D Terrain):**
1. Create a Google Cloud Project with the Earth Engine API enabled.
2. Generate a Service Account JSON key.
3. Save it as `gee_key.json` in the `aether-sar/backend` directory.

*(Note: Both of these files are ignored by `.gitignore` to keep your credentials secure).*

---

### Terminal 1: SPECTRA-FLOW (Port 8002)
Runs the Agricultural Hyperspectral AI and Crop Stress notification system.
```bash
cd spectra-flow
pip install -r requirements.txt
python api.py
```

### Terminal 2: AETHER-SAR (Port 8000)
Runs the SAR radar cloud-removal AI backend.
```bash
cd aether-sar/backend
pip install -r requirements.txt
python local_api.py
```

### Terminal 3: GEO-GRAPH (Port 8001)
Runs the topological routing backend (and connects to Aether-SAR and Spectra-Flow in the background).
```bash
cd geo-graph
pip install -r requirements.txt
python api.py
```

### Terminal 4: Web Command Console (Port 3000)
Runs the Next.js React frontend dashboard.
```bash
cd frontend
npm install
npm run dev
```

---

### API Documentation Links (Swagger UI)
Once the backend modules are running, you can test them individually via their interactive documentation:
- **Aether-SAR:** [http://localhost:8000/docs](http://localhost:8000/docs)
- **Geo-Graph:** [http://localhost:8001/docs](http://localhost:8001/docs)
- **Spectra-Flow:** [http://localhost:8002/docs](http://localhost:8002/docs)

---

### How to Run Everything at Once (Windows PowerShell)
If you don't want to open 4 separate terminals manually, you can run this single command in PowerShell from the root `Antriksh-os` directory. It will automatically pop open 4 new terminal windows and boot up the entire OS:
```powershell
Start-Process powershell -ArgumentList "-NoExit -Command `"cd spectra-flow; python api.py`""
Start-Process powershell -ArgumentList "-NoExit -Command `"cd aether-sar/backend; .\.venv\Scripts\activate; python local_api.py`""
Start-Process powershell -ArgumentList "-NoExit -Command `"cd geo-graph; python api.py`""
Start-Process powershell -ArgumentList "-NoExit -Command `"cd frontend; npm run dev`""
```

---

### How to Test the Full Pipeline:
1. Open your browser and go to `http://localhost:3000`
2. **Test Spectra-Flow & Geo-Graph Integration:** Go to the Geo-Graph tab, select a Pune disaster scenario, and click "Compute Safe Route". You should see the 4-stage loading animation showing that Geo-Graph successfully fetched the Crop Flood Mask from Spectra-Flow!
3. **Check Firestore:** Every time you compute a route or detect crop stress, check your Firebase Firestore `notifications` collection to see the live data popping in!
