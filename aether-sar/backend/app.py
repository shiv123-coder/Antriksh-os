"""
Pure Gradio API for AETHER-SAR ZeroGPU.
This replaces FastAPI to ensure compatibility with Hugging Face ZeroGPU Gradio wrapper.
"""
import asyncio
import json
import logging
import os
from dotenv import load_dotenv
load_dotenv()

import gradio as gr
import spaces

# Suppress loggers that might cause Unicode errors during ZeroGPU allocation
logging.getLogger('spaces').setLevel(logging.ERROR)
logging.getLogger('gradio').setLevel(logging.ERROR)

from app.auth.firebase_auth import verify_raw_token
from app.config import get_settings
from app.services.inference_service import run_inference
from app.services.firebase_service import log_prediction, log_system_event


def verify_token(token: str):
    user = verify_raw_token(token)
    return user.uid, user.email or ""

@spaces.GPU
def predict_gpu(sar_url: str, optical_url: str, uid: str) -> dict:
    """Synchronous wrapper for the async run_inference"""
    return asyncio.run(run_inference(sar_url=sar_url, optical_url=optical_url, user_id=uid))

def predict(sar_url: str, optical_url: str, token: str):
    try:
        uid, email = verify_token(token)
    except Exception:
        return json.dumps({"error": "Authentication failed"})

    log_system_event("info", f"Prediction started for user {uid}", {"email": email})

    try:
        result = predict_gpu(sar_url, optical_url, uid)
        record = {
            "user_id": uid,
            "user_email": email,
            "sar_url": sar_url,
            "optical_url": optical_url,
            "cloud_free_url": result["cloud_free_url"],
            "uncertainty_url": result["uncertainty_url"],
            "run_id": result["run_id"],
            "mode": result["mode"],
            "status": "completed",
        }
        prediction_id = log_prediction(record)
        log_system_event("info", f"Prediction completed: {prediction_id}", {"user_id": uid})

        return json.dumps({
            "prediction_id": str(prediction_id),
            "cloud_free_url": result["cloud_free_url"],
            "uncertainty_url": result["uncertainty_url"],
            "run_id": result["run_id"],
            "mode": result["mode"],
        })
    except Exception:
        logging.exception("Gradio prediction failed")
        log_system_event("error", "Prediction failed", {"user_id": uid})
        return json.dumps({"error": "Inference failed"})

def fetch_live(lat: float, lng: float, date_start: str, date_end: str, token: str):
    try:
        uid, email = verify_token(token)
    except Exception:
        return json.dumps({"error": "Authentication failed"})

    if not (-90.0 <= float(lat) <= 90.0 and -180.0 <= float(lng) <= 180.0):
        return json.dumps({"error": "Coordinates out of range"})
        
    log_system_event("info", f"Live GEE fetch started for user {uid} at ({lat}, {lng})", {"email": email})
    
    import ee
    settings = get_settings()
    try:
        if not ee.data.is_initialized():
            if settings.gee_credentials_json:
                ee.Initialize(ee.ServiceAccountCredentials('', key_data=settings.gee_credentials_json))
            elif os.path.exists(settings.gee_credentials_path):
                ee.Initialize(ee.ServiceAccountCredentials('', key_file=settings.gee_credentials_path))
            else:
                return json.dumps({"error": "GEE credentials not found"})
                
        point = ee.Geometry.Point([float(lng), float(lat)])
        s1 = ee.ImageCollection('COPERNICUS/S1_GRD').filterBounds(point).filterDate(date_start, date_end).filter(ee.Filter.listContains('transmitterReceiverPolarisation', 'VV')).select(['VV', 'VH']).first()
        s2 = ee.ImageCollection('COPERNICUS/S2_SR_HARMONIZED').filterBounds(point).filterDate(date_start, date_end).filter(ee.Filter.lt('CLOUDY_PIXEL_PERCENTAGE', 100)).select(['B4', 'B3', 'B2']).first()
        
        if not s1 or not s2:
            return json.dumps({"error": "No satellite data found for these coordinates and dates."})
            
        sar_url = s1.visualize(min=-25, max=0).getThumbURL({'dimensions': 256, 'region': point.buffer(2000).bounds()})
        optical_url = s2.visualize(min=0, max=3000).getThumbURL({'dimensions': 256, 'region': point.buffer(2000).bounds()})
    except Exception:
        logging.exception("Gradio GEE fetch failed")
        return json.dumps({"error": "GEE fetch failed"})

    try:
        result = predict_gpu(sar_url, optical_url, uid)
        record = {
            "user_id": uid,
            "user_email": email,
            "sar_url": sar_url,
            "optical_url": optical_url,
            "cloud_free_url": result["cloud_free_url"],
            "uncertainty_url": result["uncertainty_url"],
            "run_id": result["run_id"],
            "mode": result["mode"] + " (live fetch)",
            "status": "completed",
        }
        prediction_id = log_prediction(record)
        return json.dumps({
            "prediction_id": str(prediction_id),
            "cloud_free_url": result["cloud_free_url"],
            "uncertainty_url": result["uncertainty_url"],
            "run_id": result["run_id"],
            "mode": record["mode"],
        })
    except Exception:
        logging.exception("Gradio live inference failed")
        return json.dumps({"error": "Inference failed"})


def upload_image(file_path: str, token: str):
    try:
        uid, _ = verify_token(token)
    except Exception:
        return json.dumps({"error": "Authentication failed"})

    import cloudinary.uploader
    try:
        response = cloudinary.uploader.upload(
            file_path,
            folder=f"aether-sar/uploads/{uid}",
            resource_type="image",
        )
        return json.dumps({"url": response.get("secure_url")})
    except Exception:
        logging.exception("Gradio Cloudinary upload failed")
        return json.dumps({"error": "Upload failed"})


def get_history(limit: float, token: str):
    try:
        uid, _ = verify_token(token)
    except Exception:
        return json.dumps({"error": "Authentication failed"})

    from app.services.firebase_service import get_user_predictions
    bounded_limit = max(1, min(int(limit or 20), 100))
    items = get_user_predictions(uid, limit=bounded_limit)
    return json.dumps({"predictions": items})

with gr.Blocks() as demo:
    gr.Markdown("# AETHER-SAR Pure Gradio API")
    with gr.Tab("Predict"):
        sar_in = gr.Textbox(label="SAR URL")
        opt_in = gr.Textbox(label="Optical URL")
        token_in = gr.Textbox(label="Firebase Token (Bearer ...)")
        predict_btn = gr.Button("Predict")
        predict_out = gr.Textbox(label="Result JSON")
        predict_btn.click(predict, inputs=[sar_in, opt_in, token_in], outputs=[predict_out], api_name="predict")
        
    with gr.Tab("Fetch Live"):
        lat_in = gr.Number(label="Latitude")
        lng_in = gr.Number(label="Longitude")
        ds_in = gr.Textbox(label="Date Start (YYYY-MM-DD)")
        de_in = gr.Textbox(label="Date End (YYYY-MM-DD)")
        ftoken_in = gr.Textbox(label="Firebase Token (Bearer ...)")
        fetch_btn = gr.Button("Fetch & Predict")
        fetch_out = gr.Textbox(label="Result JSON")
        fetch_btn.click(fetch_live, inputs=[lat_in, lng_in, ds_in, de_in, ftoken_in], outputs=[fetch_out], api_name="fetch_live")
        
    with gr.Tab("Upload Image"):
        img_in = gr.Image(type="filepath", label="Upload Image")
        utoken_in = gr.Textbox(label="Firebase Token (Bearer ...)")
        upload_btn = gr.Button("Upload to Cloudinary")
        upload_out = gr.Textbox(label="Result JSON")
        upload_btn.click(upload_image, inputs=[img_in, utoken_in], outputs=[upload_out], api_name="upload_image")
        
    with gr.Tab("History"):
        limit_in = gr.Number(value=20, label="Limit")
        htoken_in = gr.Textbox(label="Firebase Token (Bearer ...)")
        hist_btn = gr.Button("Get History")
        hist_out = gr.Textbox(label="Result JSON")
        hist_btn.click(get_history, inputs=[limit_in, htoken_in], outputs=[hist_out], api_name="get_history")

if __name__ == '__main__':
    demo.launch(share=False)
