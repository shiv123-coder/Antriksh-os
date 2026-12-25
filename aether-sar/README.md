# AETHER-SAR — ANTARIKSH-OS

Radar-guided optical cloud removal with epistemic uncertainty heatmaps, powered by a Dual-Head U-Net PyTorch model.

## Architecture

| Layer | Stack |
|-------|-------|
| Frontend | React 19 + Vite + Tailwind CSS (port **5173**) |
| Backend | FastAPI + PyTorch (port **8000**) |
| Auth | Firebase Authentication (JWT) |
| Database | Cloud Firestore |
| Storage | Firebase Cloud Storage |

## Project Structure

```
aether-sar/
├── backend/
│   ├── app/
│   │   ├── main.py                 # FastAPI entry point
│   │   ├── config.py               # Environment settings
│   │   ├── auth/firebase_auth.py   # JWT validation
│   │   ├── api/                    # REST endpoints
│   │   ├── models/aether_sar_model.py  # Dual-Head U-Net
│   │   ├── services/               # Firebase + inference
│   │   └── utils/colormap.py       # Uncertainty visualization
│   ├── train.py                    # SEN12MS-CR training script
│   ├── scripts/set_admin.py        # Grant admin role
│   └── requirements.txt
└── frontend/
    └── src/
        ├── pages/                  # Login, Dashboard, Admin
        ├── components/             # Upload, Results, Analytics
        └── context/AuthContext.jsx
```

## Setup

### 1. Firebase Project

1. Create a project at [Firebase Console](https://console.firebase.google.com).
2. Enable **Authentication** (Email/Password).
3. Create a **Firestore** database.
4. Create a **Cloud Storage** bucket.
5. Download the **service account JSON** → save as `backend/firebase-service-account.json`.
6. Copy web app config into `frontend/.env` (see `.env.example` files).

Firestore indexes (create if prompted):

- Collection `predictions`: `user_id` ASC, `created_at` DESC
- Collection `system_logs`: `timestamp` DESC

### 2. Backend

```bash
cd aether-sar/backend
python -m venv .venv
.venv\Scripts\activate        # Windows
pip install -r requirements.txt
copy .env.example .env        # Edit with your values
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

### 3. Frontend

```bash
cd aether-sar/frontend
npm install
copy .env.example .env        # Edit with Firebase web config
npm run dev
```

Open [http://localhost:5173](http://localhost:5173).

### 4. Admin Access

```bash
cd aether-sar/backend
python scripts/set_admin.py admin@yourorg.com
```

The user must sign out and sign back in for the admin claim to take effect.

## Training (SEN12MS-CR)

Download the [SEN12MS-CR dataset](https://mediatum.ub.tum.de/1554803) and organize as:

```
data/sen12ms-cr/
  train/
    sar/
    cloudy/
    cloud_free/
  val/
    ...
```

```bash
python train.py --data-dir ./data/sen12ms-cr --epochs 50 --output ./weights/aether_sar.pth
```

## API Endpoints

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| POST | `/api/predict` | User | Run cloud removal inference |
| GET | `/api/history` | User | User prediction history |
| GET | `/api/health` | User | Health check |
| GET | `/api/admin/logs` | Admin | System logs |
| GET | `/api/admin/predictions` | Admin | All predictions |
| GET | `/api/admin/storage` | Admin | Storage usage stats |
| GET | `/api/admin/analytics` | Admin | Analytics summary |

## Model

**Dual-Head U-Net** accepts 6-channel input (3 SAR + 3 cloudy RGB):

- **Head 1**: 3-channel cloud-free RGB (MSE/L1 loss)
- **Head 2**: 1-channel epistemic uncertainty (Gaussian NLL loss)

Inference supports `float16` on CUDA via `USE_HALF_PRECISION=true`.

Without trained weights, the backend runs a deterministic mock pipeline for development.

## License

Licensed under the [Apache License 2.0](../LICENSE). Built and intended for academic and research use.
