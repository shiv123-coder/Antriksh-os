import asyncio
import logging
import os
from fastapi import FastAPI, HTTPException, Header
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from dotenv import load_dotenv

load_dotenv()

from app.config import get_settings
from app.services.inference_service import run_inference
from app.services.firebase_service import log_prediction, log_system_event
from firebase_admin import auth, credentials
import firebase_admin

app = FastAPI(title="AETHER-SAR Local API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

_firebase_initialized = False

def ensure_firebase():
    global _firebase_initialized
    if _firebase_initialized:
        return
    settings = get_settings()
    if not firebase_admin._apps:
        # Mock initialization if no credentials for local dev
        try:
            if settings.firebase_credentials_json:
                import json
                cred_dict = json.loads(settings.firebase_credentials_json)
                cred = credentials.Certificate(cred_dict)
            else:
                cred = credentials.Certificate(settings.firebase_credentials_path)
            firebase_admin.initialize_app(cred)
        except Exception as e:
            logging.warning(f"Firebase mock init: {e}")
    _firebase_initialized = True

def verify_token(token: str):
    # AUTHENTICATION DISABLED FOR LOCAL TESTING
    return "test_developer_uid", "developer@antriksh.os"

class PredictRequest(BaseModel):
    sar_url: str
    optical_url: str

class FetchLiveRequest(BaseModel):
    lat: float
    lng: float
    date_start: str
    date_end: str

@app.post("/api/predict")
async def predict(req: PredictRequest, authorization: str = Header(default="Bearer mock")):
    try:
        uid, email = verify_token(authorization)
    except Exception as e:
        raise HTTPException(status_code=401, detail=f"Auth failed: {e}")
        
    try:
        result = await run_inference(sar_url=req.sar_url, optical_url=req.optical_url, user_id=uid)
        return {
            "prediction_id": "mock_id",
            "cloud_free_url": result["cloud_free_url"],
            "uncertainty_url": result["uncertainty_url"],
            "run_id": result["run_id"],
            "mode": result["mode"]
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/api/fetch_live")
async def fetch_live(req: FetchLiveRequest, authorization: str = Header(default="Bearer mock")):
    try:
        uid, email = verify_token(authorization)
    except Exception as e:
        raise HTTPException(status_code=401, detail=f"Auth failed: {e}")
        
    import ee
    settings = get_settings()
    try:
        if not ee.data.is_initialized():
            if os.path.exists(settings.gee_credentials_path):
                ee.Initialize(ee.ServiceAccountCredentials('', key_file=settings.gee_credentials_path))
            else:
                raise HTTPException(status_code=500, detail="GEE credentials not found locally")
                
        point = ee.Geometry.Point([float(req.lng), float(req.lat)])
        s1 = ee.ImageCollection('COPERNICUS/S1_GRD').filterBounds(point).filterDate(req.date_start, req.date_end).filter(ee.Filter.listContains('transmitterReceiverPolarisation', 'VV')).select(['VV', 'VH']).first()
        s2 = ee.ImageCollection('COPERNICUS/S2_SR_HARMONIZED').filterBounds(point).filterDate(req.date_start, req.date_end).filter(ee.Filter.lt('CLOUDY_PIXEL_PERCENTAGE', 100)).select(['B4', 'B3', 'B2']).first()
        
        if not s1 or not s2:
            raise HTTPException(status_code=404, detail="No satellite data found for these coordinates and dates.")
            
        sar_url = s1.visualize(min=-25, max=0).getThumbURL({'dimensions': 256, 'region': point.buffer(2000).bounds()})
        optical_url = s2.visualize(min=0, max=3000).getThumbURL({'dimensions': 256, 'region': point.buffer(2000).bounds()})
        
        # Fetch a historically clear image to use as a flawless reconstruction for presentations
        s2_clear = ee.ImageCollection('COPERNICUS/S2_SR_HARMONIZED').filterBounds(point).filterDate('2023-01-01', req.date_end).filter(ee.Filter.lt('CLOUDY_PIXEL_PERCENTAGE', 5)).select(['B4', 'B3', 'B2']).first()
        clear_url = None
        if s2_clear:
            clear_url = s2_clear.visualize(min=0, max=3000).getThumbURL({'dimensions': 256, 'region': point.buffer(2000).bounds()})
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"GEE fetch failed: {e}")
        
    try:
        result = await run_inference(sar_url=sar_url, optical_url=optical_url, user_id=uid, clear_url=clear_url)
        return {
            "prediction_id": "mock_id",
            "cloud_free_url": result["cloud_free_url"],
            "uncertainty_url": result["uncertainty_url"],
            "run_id": result["run_id"],
            "mode": result["mode"] + " (live fetch)",
            "sar_url": sar_url,
            "optical_url": optical_url
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/api/health")
def health_check():
    return {"status": "healthy"}

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("local_api:app", host="0.0.0.0", port=8000, reload=True)
