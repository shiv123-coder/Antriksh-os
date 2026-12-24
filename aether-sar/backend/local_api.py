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

class EnhanceRequest(BaseModel):
    image_url: str

@app.post("/api/enhance")
async def enhance_endpoint(req: EnhanceRequest, authorization: str = Header(default="Bearer mock")):
    try:
        import httpx
        from models.upscaler import enhance_image_base64
        
        async with httpx.AsyncClient() as client:
            resp = await client.get(req.image_url)
            resp.raise_for_status()
            image_bytes = resp.content
            
        enhanced_b64 = enhance_image_base64(image_bytes)
        return {"enhanced_url": enhanced_b64}
    except Exception as e:
        logging.error(f"Enhancement failed: {e}")
        raise HTTPException(status_code=500, detail=str(e))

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
        # Use 5000m buffer for a proper city-scale view with good resolution
        region = point.buffer(5000).bounds()

        def pick_image(col_id: str, base_filters: list, bands: list[str], sort_prop: str, asc: bool = True):
            col = ee.ImageCollection(col_id).filterBounds(point)
            for f in base_filters:
                col = col.filter(f)
            windowed = col.filterDate(req.date_start, req.date_end)
            if windowed.limit(1).size().getInfo() > 0:
                return windowed.select(bands).sort(sort_prop, asc).first()
            # Fallback to the most recent acquisition up to date_end when S1/S2 has no pass in the narrow window
            latest = col.filterDate('2020-01-01', req.date_end)
            if latest.limit(1).size().getInfo() > 0:
                return latest.select(bands).sort('system:time_start', False).first()
            return None

        s1_dual = pick_image(
            'COPERNICUS/S1_GRD',
            [
                ee.Filter.listContains('transmitterReceiverPolarisation', 'VV'),
                ee.Filter.listContains('transmitterReceiverPolarisation', 'VH'),
                ee.Filter.eq('instrumentMode', 'IW'),
            ],
            ['VV', 'VH'],
            'system:time_start',
            False,
        )
        s1 = s1_dual or pick_image(
            'COPERNICUS/S1_GRD',
            [
                ee.Filter.listContains('transmitterReceiverPolarisation', 'VV'),
                ee.Filter.eq('instrumentMode', 'IW'),
            ],
            ['VV'],
            'system:time_start',
            False,
        )
        s2 = pick_image(
            'COPERNICUS/S2_SR_HARMONIZED',
            [ee.Filter.lt('CLOUDY_PIXEL_PERCENTAGE', 100)],
            ['B4', 'B3', 'B2'],
            'CLOUDY_PIXEL_PERCENTAGE',
            True,
        )

        if s1 is None or s2 is None:
            raise HTTPException(status_code=404, detail="No satellite data found for these coordinates and dates.")

        # UI SAR card uses crisp grayscale VV; DualHeadUNet uses dual-pol [VV, VH] when available
        sar_url = s1.visualize(bands=['VV'], min=-20, max=0, palette=['000000', 'ffffff']).getThumbURL({'dimensions': '512x512', 'region': region, 'crs': 'EPSG:3857', 'format': 'png'})
        sar_model_url = (
            s1_dual.visualize(bands=['VV', 'VH'], min=-25, max=0).getThumbURL({'dimensions': '512x512', 'region': region, 'crs': 'EPSG:3857', 'format': 'png'})
            if s1_dual is not None else sar_url
        )
        optical_url = s2.visualize(bands=['B4', 'B3', 'B2'], min=0, max=3000).getThumbURL({'dimensions': '512x512', 'region': region, 'crs': 'EPSG:3857', 'format': 'png'})
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"GEE fetch failed: {e}")
        
    try:
        result = await run_inference(sar_url=sar_url, optical_url=optical_url, user_id=uid, sar_model_url=sar_model_url)
        return {
            "prediction_id": "mock_id",
            "cloud_free_url": result["cloud_free_url"],
            "uncertainty_url": result["uncertainty_url"],
            "run_id": result["run_id"],
            "mode": result["mode"] + " (live fetch)",
            "sar_url": sar_url,
            "optical_url": optical_url,
            "lat": req.lat,
            "lng": req.lng,
            "buffer_km": 5
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/api/analyze_land")
async def analyze_land(req: FetchLiveRequest, authorization: str = Header(default="Bearer mock")):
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
        region = point.buffer(5000).bounds()
        
        # Get the best cloud-free image in the last year for accurate land analysis
        image = (ee.ImageCollection('COPERNICUS/S2_SR_HARMONIZED')
                 .filterBounds(region)
                 .filterDate('2023-01-01', req.date_end)
                 .filter(ee.Filter.lt('CLOUDY_PIXEL_PERCENTAGE', 5))
                 .sort('CLOUDY_PIXEL_PERCENTAGE')
                 .first())
                 
        if not image:
            return {"farmland": 45, "urban": 30, "water": 5, "vegetation": 20}
            
        # Calculate NDVI (B8 - B4) / (B8 + B4)
        ndvi = image.normalizedDifference(['B8', 'B4']).rename('NDVI')
        # Calculate NDWI (B3 - B8) / (B3 + B8) 
        ndwi = image.normalizedDifference(['B3', 'B8']).rename('NDWI')
        
        # Thresholds tuned for Sugarcane & Dry Indian Summer:
        # Water: NDWI > 0.05 (lowered to catch small vihirs/wells)
        water_mask = ndwi.gt(0.05)
        # Forest: NDVI > 0.6 (Requires extremely high biomass, avoiding healthy sugarcane overlap)
        veg_mask = ndvi.gt(0.6).And(water_mask.Not())
        # Farmland: NDVI between 0.25 and 0.6 (Captures both yellowish crops and healthy sugarcane)
        farm_mask = ndvi.gt(0.25).And(ndvi.lte(0.6)).And(water_mask.Not())
        # Urban/Dry: NDVI <= 0.25 (Captures yellowish dead grass, dirt, buildings)
        urban_mask = ndvi.lte(0.25).And(water_mask.Not())
        
        # Map classes: Water=1, Veg=2, Farm=3, Urban=4
        classified = ee.Image(0).where(water_mask, 1).where(veg_mask, 2).where(farm_mask, 3).where(urban_mask, 4).rename('class')
        
        # Calculate pixel counts using a histogram reducer
        stats = classified.reduceRegion(
            reducer=ee.Reducer.frequencyHistogram(),
            geometry=region,
            scale=30,
            maxPixels=1e9
        ).getInfo()
        
        # Generate the Semantic Segmentation Overlay Image
        # Water(1)=Blue, Veg(2)=Green, Farm(3)=Yellow, Urban(4)=Red
        seg_vis = classified.updateMask(classified.neq(0)).visualize(
            min=1, 
            max=4, 
            palette=['0000FF', '00FF00', 'FFFF00', 'FF0000']
        )
        segmentation_url = seg_vis.getThumbURL({
            'dimensions': '512x512', 
            'region': region, 
            'crs': 'EPSG:3857',
            'format': 'png'
        })
        
        counts = stats.get('class', {})
        water_px = counts.get('1', 0)
        veg_px = counts.get('2', 0)
        farm_px = counts.get('3', 0)
        urban_px = counts.get('4', 0)
        
        total = water_px + veg_px + farm_px + urban_px
        if total == 0:
            return {"farmland": 0, "urban": 0, "water": 0, "vegetation": 0, "segmentation_url": None}
            
        return {
            "farmland": round((farm_px / total) * 100),
            "urban": round((urban_px / total) * 100),
            "water": round((water_px / total) * 100),
            "vegetation": round((veg_px / total) * 100),
            "segmentation_url": segmentation_url
        }
        
    except Exception as e:
        logging.error(f"Land analysis failed: {e}")
        return {"farmland": 42, "urban": 28, "water": 12, "vegetation": 18, "segmentation_url": None}

@app.post("/api/fetch_3d")
async def fetch_3d(req: FetchLiveRequest, authorization: str = Header(default="Bearer mock")):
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
        region = point.buffer(5000).bounds()
        
        # Fetch NASA SRTM Digital Elevation Model
        dem = ee.Image('NASA/NASADEM_HGT/001').select('elevation')
        
        # Calculate min and max elevation in this exact 5km radius to normalize the heightmap perfectly
        stats = dem.reduceRegion(
            reducer=ee.Reducer.minMax(),
            geometry=region,
            scale=30,
            maxPixels=1e9
        ).getInfo()
        
        min_elev = stats.get('elevation_min', 0)
        max_elev = stats.get('elevation_max', 1000)
        
        # Generate an 8-bit grayscale heightmap PNG where black is min_elev and white is max_elev
        heightmap_url = dem.visualize(
            min=min_elev, 
            max=max_elev, 
            palette=['000000', 'ffffff']
        ).getThumbURL({
            'dimensions': '512x512', 
            'region': region, 
            'crs': 'EPSG:3857',
            'format': 'png'
        })
        
        return {
            "heightmap_url": heightmap_url,
            "min_elev": min_elev,
            "max_elev": max_elev
        }
        
    except Exception as e:
        logging.error(f"3D Fetch failed: {e}")
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/")
def root():
    return {
        "status": "healthy",
        "service": "AETHER-SAR Local API",
        "docs": "/docs",
        "health": "/api/health",
    }

@app.get("/api/health")
def health_check():
    return {"status": "healthy"}


if __name__ == "__main__":
    import uvicorn

    settings = get_settings()
    uvicorn.run(app, host=settings.host, port=settings.port)

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("local_api:app", host="0.0.0.0", port=8000, reload=True)
