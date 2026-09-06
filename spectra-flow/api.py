"""SPECTRA-FLOW — RGB → 64-band HS (INT8 ONNX) → NDWI / crop stress."""

from __future__ import annotations

import base64
import io
import os
import tempfile
from pathlib import Path

import cv2
import httpx
import numpy as np
import onnxruntime as ort
import torch
import torch.nn as nn
from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from onnxruntime.quantization import QuantType, quantize_dynamic
from PIL import Image
from pydantic import BaseModel, Field

from dotenv import load_dotenv
load_dotenv()
import cloudinary
import cloudinary.uploader
import firebase_admin
from firebase_admin import credentials
from firebase_admin import firestore
import datetime
import functools

ROOT = Path(__file__).resolve().parent

# Initialize Firebase Admin SDK
try:
    cred = credentials.Certificate(str(ROOT.parent / "firebase-service-account.json"))
    if not firebase_admin._apps:
        firebase_admin.initialize_app(cred)
    db = firestore.client()
except Exception as e:
    print(f"Warning: Could not initialize Firebase Admin SDK. Notifications will not be sent. Error: {e}")
    db = None
ONNX_FP32 = ROOT / "spectra_flow.onnx"
ONNX_INT8 = ROOT / "spectra_flow.int8.onnx"
BAND_GREEN, BAND_NIR = 16, 48
DRY_MAX, FLOOD_MIN = -0.1, 0.3
MAX_SIDE = 256
AETHER_URL = os.getenv("AETHER_API_URL", "http://localhost:8000")
VIDEO_FRAMES = 8

app = FastAPI(title="SPECTRA-FLOW")
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])


class Pointwise1DCNN(nn.Module):
    """Per-pixel Conv1d k=1: RGB (3) → 64 HS bands."""

    def __init__(self, hidden: int = 32, out_ch: int = 64):
        super().__init__()
        self.net = nn.Sequential(
            nn.Conv1d(3, hidden, 1),
            nn.ReLU(inplace=True),
            nn.Conv1d(hidden, hidden, 1),
            nn.ReLU(inplace=True),
            nn.Conv1d(hidden, out_ch, 1),
        )
        self._init_spectral_prior()

    def _init_spectral_prior(self) -> None:
        wl = torch.linspace(400.0, 1000.0, 64)
        rgb_resp = torch.stack(
            [
                torch.exp(-0.5 * ((wl - 650.0) / 40.0) ** 2),
                torch.exp(-0.5 * ((wl - 550.0) / 40.0) ** 2),
                torch.exp(-0.5 * ((wl - 450.0) / 40.0) ** 2),
            ],
            dim=1,
        )
        rgb_resp = rgb_resp / (rgb_resp.sum(dim=1, keepdim=True) + 1e-8)
        rgb_resp[wl > 750.0] = torch.tensor([0.90, 0.50, -0.40])
        with torch.no_grad():
            c1, c2, c3 = self.net[0], self.net[2], self.net[4]
            c1.weight.zero_(); c1.bias.zero_(); c1.weight[:3, :, 0] = torch.eye(3)
            c2.weight.zero_(); c2.bias.zero_(); c2.weight[:, :, 0] = torch.eye(32)
            c3.weight.zero_(); c3.bias.zero_(); c3.weight[:, :3, 0] = rgb_resp

    def forward(self, rgb: torch.Tensor) -> torch.Tensor:
        b, _, h, w = rgb.shape
        return self.net(rgb.reshape(b, 3, h * w)).reshape(b, 64, h, w)


def export_onnx() -> None:
    model = Pointwise1DCNN().eval()
    dummy = torch.rand(1, 3, 32, 32)
    torch.onnx.export(
        model, dummy, str(ONNX_FP32),
        input_names=["rgb"], output_names=["hs"],
        dynamic_axes={"rgb": {0: "b", 2: "h", 3: "w"}, "hs": {0: "b", 2: "h", 3: "w"}},
        opset_version=17, dynamo=False,
    )
    quantize_dynamic(str(ONNX_FP32), str(ONNX_INT8), weight_type=QuantType.QInt8)


def load_session() -> ort.InferenceSession:
    if not ONNX_INT8.exists():
        export_onnx()
    sess = ort.InferenceSession(str(ONNX_INT8), providers=["CPUExecutionProvider"])
    dummy = np.zeros((1, 3, 32, 32), dtype=np.float32)
    for _ in range(3):
        sess.run(None, {"rgb": dummy})
    return sess


SESSION = load_session()


def _resize_rgb(img: Image.Image) -> np.ndarray:
    img = img.convert("RGB")
    w, h = img.size
    scale = MAX_SIDE / max(w, h)
    if scale < 1:
        img = img.resize((max(1, int(w * scale)), max(1, int(h * scale))), Image.BILINEAR)
    return np.clip(np.asarray(img, dtype=np.float32) / 255.0, 0.0, 1.0)


def _png(arr: np.ndarray) -> str:
    if arr.ndim == 2:
        arr = np.stack([arr, arr, arr], axis=-1)
    img = Image.fromarray((np.clip(arr, 0, 1) * 255).astype(np.uint8))
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    return base64.b64encode(buf.getvalue()).decode()


def _upload_png(arr: np.ndarray) -> str:
    if not os.getenv("CLOUDINARY_URL"):
        return ""
    if arr.ndim == 2:
        arr = np.stack([arr, arr, arr], axis=-1)
    img = Image.fromarray((np.clip(arr, 0, 1) * 255).astype(np.uint8))
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    try:
        res = cloudinary.uploader.upload(buf.getvalue(), folder="spectra-flow")
        return res.get("secure_url", "")
    except Exception as e:
        print(f"Cloudinary upload error: {e}")
        return ""

def predict_crop_type(hs: np.ndarray) -> tuple[str, str]:
    mean_hs = hs.mean(axis=(1, 2))
    if mean_hs[30] > mean_hs[40]:
        return "Sugarcane", "Apply deep furrow irrigation within 48 hours."
    elif mean_hs[20] > 0.5:
        return "Wheat", "Apply sprinkler irrigation."
    else:
        return "Cotton", "Apply drip irrigation to preserve soil moisture."

def calculate_biophysics(hs: np.ndarray) -> tuple[float, float]:
    mean_hs = hs.mean(axis=(1, 2))
    nir, red, green = mean_hs[BAND_NIR], mean_hs[10], mean_hs[BAND_GREEN]
    lai = max(0.1, float(min(6.0, (nir / (red + 1e-8)) * 0.45)))
    cab = max(10.0, float(min(80.0, ((nir / (green + 1e-8)) - 1) * 30)))
    return round(lai, 2), round(cab, 2)


def _alert(ndwi: np.ndarray, crop_name: str, solution: str, lai: float, cab: float) -> dict:
    dry, flood = ndwi < DRY_MAX, ndwi >= FLOOD_MIN
    dry_f, flood_f, mean = float(dry.mean()), float(flood.mean()), float(ndwi.mean())
    if flood_f >= 0.15:
        level, msg = "FLOOD", f"{crop_name} submerged. Standing water detected. Forward flood mask to GEO-GRAPH."
    elif dry_f >= 0.40 or mean < -0.2:
        level, msg = "HIGH", f"Severe {crop_name} water stress. {solution}"
    elif dry_f >= 0.20:
        level, msg = "MODERATE", f"Developing {crop_name} water stress. Irrigation advised within 7 days."
    else:
        level, msg = "LOW", f"{crop_name} canopy moisture adequate over the 7-day horizon."
    return {
        "module": "SPECTRA-FLOW",
        "crop_type": crop_name,
        "horizon_days": 7,
        "alert_level": level,
        "mean_ndwi": round(mean, 4),
        "dry_fraction": round(dry_f, 4),
        "healthy_fraction": round(float(((ndwi >= DRY_MAX) & (ndwi < FLOOD_MIN)).mean()), 4),
        "flooded_fraction": round(flood_f, 4),
        "pixel_count": int(ndwi.size),
        "message": msg,
        "lai": lai,
        "cab": cab,
    }


@functools.lru_cache(maxsize=128)
def _cached_onnx_inference(img_bytes: bytes) -> np.ndarray:
    nchw = np.frombuffer(img_bytes, dtype=np.float32).reshape(1, 3, 256, 256)
    return SESSION.run(None, {"rgb": nchw})[0][0]

def infer_rgb(rgb_hwc: np.ndarray, source: str) -> dict:
    nchw = rgb_hwc.transpose(2, 0, 1)[None].astype(np.float32)
    hs = _cached_onnx_inference(nchw.tobytes())
    
    # NDVI Masking
    red, nir = hs[10], hs[BAND_NIR]
    ndvi = np.clip((nir - red) / (nir + red + 1e-8), -1.0, 1.0)
    mean_ndvi = float(ndvi.mean())
    if mean_ndvi < 0.2:
        return {
            "alert": {
                "module": "SPECTRA-FLOW",
                "alert_level": "LOW",
                "message": "No Crop Detected (Barren/Road). Please scan a farm area.",
                "crop_type": "None"
            },
            "source": source,
            "source_png": _png(rgb_hwc),
            "ndwi_heatmap_png": "",
            "flood_mask_png": "",
            "source_url": "",
            "ndwi_heatmap_url": "",
            "flood_mask_url": "",
            "flood_mask": []
        }

    crop_name, solution = predict_crop_type(hs)
    lai, cab = calculate_biophysics(hs)
    
    green = hs[BAND_GREEN]
    ndwi = np.clip((green - nir) / (green + nir + 1e-8), -1.0, 1.0)
    heatmap = np.zeros((*ndwi.shape, 3), dtype=np.float32)
    heatmap[ndwi < DRY_MAX] = (1.0, 0.0, 0.0)
    heatmap[(ndwi >= DRY_MAX) & (ndwi < FLOOD_MIN)] = (0.0, 1.0, 0.0)
    heatmap[ndwi >= FLOOD_MIN] = (0.0, 0.0, 1.0)
    flood = np.zeros_like(heatmap)
    flood[ndwi >= FLOOD_MIN] = (0.0, 0.0, 1.0)
    
    res = {
        "alert": _alert(ndwi, crop_name, solution, lai, cab),
        "source": source,
        "source_png": _png(rgb_hwc),
        "ndwi_heatmap_png": _png(heatmap),
        "flood_mask_png": _png(flood),
        "source_url": _upload_png(rgb_hwc),
        "ndwi_heatmap_url": _upload_png(heatmap),
        "flood_mask_url": _upload_png(flood),
        "flood_mask": (ndwi >= FLOOD_MIN).astype(int).tolist(),
    }
    
    if db is not None:
        alert_level = res["alert"]["alert_level"]
        if alert_level in ["HIGH", "FLOOD"]:
            try:
                notification = res["alert"].copy()
                notification["timestamp"] = datetime.datetime.utcnow()
                db.collection("notifications").add(notification)
            except Exception as e:
                print(f"Warning: Failed to push notification to Firestore: {e}")

    return res


def rgb_from_bytes(data: bytes) -> np.ndarray:
    try:
        return _resize_rgb(Image.open(io.BytesIO(data)))
    except Exception as e:
        raise HTTPException(400, f"Could not read image: {e}") from e


def fetch_aether(lat: float, lng: float, date_start: str, date_end: str) -> bytes | None:
    try:
        r = httpx.post(
            f"{AETHER_URL}/api/fetch_live",
            json={"lat": lat, "lng": lng, "date_start": date_start, "date_end": date_end},
            timeout=3.0,
        )
        if r.status_code != 200:
            return None
        url = r.json().get("cloud_free_url") or r.json().get("optical_url")
        if not url:
            return None
        img = httpx.get(url, timeout=20.0)
        img.raise_for_status()
        return img.content
    except Exception:
        return None


def fetch_world_imagery(lat: float, lng: float) -> bytes:
    pad = 0.02
    bbox = f"{lng - pad},{lat - pad},{lng + pad},{lat + pad}"
    url = (
        "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/export"
        f"?bbox={bbox}&bboxSR=4326&imageSR=4326&size=512,512&format=jpg&f=image"
    )
    r = httpx.get(url, timeout=25.0)
    r.raise_for_status()
    if len(r.content) < 500:
        raise HTTPException(502, "Satellite imagery service returned an empty image")
    return r.content


def frames_from_video(data: bytes) -> list[np.ndarray]:
    suffix = ".mp4"
    with tempfile.NamedTemporaryFile(suffix=suffix, delete=False) as tmp:
        tmp.write(data)
        path = tmp.name
    cap = cv2.VideoCapture(path)
    try:
        n = int(cap.get(cv2.CAP_PROP_FRAME_COUNT) or 0)
        if n <= 0:
            grabbed = []
            while True:
                ok, frame = cap.read()
                if not ok:
                    break
                grabbed.append(frame)
            n = len(grabbed)
            if n == 0:
                raise HTTPException(400, "No frames in video")
            idxs = np.linspace(0, n - 1, num=min(VIDEO_FRAMES, n), dtype=int)
            picked = [grabbed[i] for i in idxs]
        else:
            idxs = np.linspace(0, n - 1, num=min(VIDEO_FRAMES, n), dtype=int)
            picked = []
            for i in idxs:
                cap.set(cv2.CAP_PROP_POS_FRAMES, int(i))
                ok, frame = cap.read()
                if ok:
                    picked.append(frame)
        if not picked:
            raise HTTPException(400, "Could not decode video frames")
        out = []
        for frame in picked:
            rgb = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
            out.append(_resize_rgb(Image.fromarray(rgb)))
        return out
    finally:
        cap.release()
        os.unlink(path)


class AnalyzeRequest(BaseModel):
    rgb: list = Field(..., description="HxWx3 array (0–1 or 0–255)")


class SatelliteRequest(BaseModel):
    lat: float = 18.6298
    lng: float = 74.0013
    date_start: str = "2026-08-14"
    date_end: str = "2026-08-21"


@app.get("/api/health")
def health():
    return {"status": "healthy", "module": "SPECTRA-FLOW", "model": ONNX_INT8.name}


@app.post("/api/analyze")
def analyze(req: AnalyzeRequest):
    arr = np.asarray(req.rgb, dtype=np.float32)
    if arr.ndim != 3 or arr.shape[-1] != 3:
        raise HTTPException(400, "rgb must be HxWx3")
    if arr.max() > 1.5:
        arr = arr / 255.0
    h, w = arr.shape[:2]
    if max(h, w) > MAX_SIDE:
        img = Image.fromarray((np.clip(arr, 0, 1) * 255).astype(np.uint8))
        arr = _resize_rgb(img)
    return infer_rgb(np.clip(arr, 0.0, 1.0), "array")


@app.post("/api/analyze/image")
async def analyze_image(file: UploadFile = File(...)):
    rgb = rgb_from_bytes(await file.read())
    return infer_rgb(rgb, "image")


@app.post("/api/analyze/video")
async def analyze_video(file: UploadFile = File(...)):
    frames = frames_from_video(await file.read())
    results = [infer_rgb(f, "video") for f in frames]
    rank = {"LOW": 0, "MODERATE": 1, "HIGH": 2, "FLOOD": 3}
    worst = max(results, key=lambda r: rank.get(r["alert"]["alert_level"], 0))
    return {
        "alert": {**worst["alert"], "sampled_frames": len(results)},
        "source": "video",
        "frames": [
            {
                "index": i,
                "alert": r["alert"],
                "source_png": r["source_png"],
                "ndwi_heatmap_png": r["ndwi_heatmap_png"],
                "flood_mask_png": r["flood_mask_png"],
            }
            for i, r in enumerate(results)
        ],
    }


@app.post("/api/analyze/satellite")
def analyze_satellite(req: SatelliteRequest):
    blob = fetch_aether(req.lat, req.lng, req.date_start, req.date_end)
    source = "aether-sar"
    if blob is None:
        try:
            blob = fetch_world_imagery(req.lat, req.lng)
            source = "world-imagery"
        except HTTPException:
            raise
        except Exception as e:
            raise HTTPException(502, f"Satellite fetch failed: {e}") from e
    return infer_rgb(rgb_from_bytes(blob), source)


if __name__ == "__main__":
    import uvicorn

    uvicorn.run("api:app", host="0.0.0.0", port=8002, reload=False)
