"""
Pure Gradio API for AETHER-SAR ZeroGPU.
This replaces FastAPI to ensure compatibility with Hugging Face ZeroGPU Gradio wrapper.
"""
import asyncio
import json
import logging
import os
import gradio as gr
import spaces
from firebase_admin import auth, credentials
import firebase_admin

# Suppress loggers that might cause Unicode errors during ZeroGPU allocation
logging.getLogger('spaces').setLevel(logging.ERROR)
logging.getLogger('gradio').setLevel(logging.ERROR)

from app.config import get_settings
from app.services.inference_service import run_inference
from app.services.firebase_service import log_prediction, log_system_event

_firebase_initialized = False

def ensure_firebase():
    global _firebase_initialized
    if _firebase_initialized:
        return
    settings = get_settings()
    if not firebase_admin._apps:
        if settings.firebase_credentials_json:
            cred_dict = json.loads(settings.firebase_credentials_json)
            cred = credentials.Certificate(cred_dict)
        else:
            cred_path = settings.firebase_credentials_path
            if not os.path.exists(cred_path) and os.path.exists(f"/etc/secrets/{os.path.basename(cred_path)}"):
                cred_path = f"/etc/secrets/{os.path.basename(cred_path)}"
            cred = credentials.Certificate(cred_path)
        firebase_admin.initialize_app(cred)
    _firebase_initialized = True

def verify_token(token: str):
    ensure_firebase()
    if not token or not token.startswith("Bearer "):
        raise ValueError("Missing or invalid authorization header")
    token_str = token.split("Bearer ")[1]
    decoded = auth.verify_id_token(token_str)
    return decoded["uid"], decoded.get("email")

@spaces.GPU
def predict_gpu(sar_url: str, optical_url: str, uid: str) -> dict:
    """Synchronous wrapper for the async run_inference"""
    return asyncio.run(run_inference(sar_url=sar_url, optical_url=optical_url, user_id=uid))

def predict(sar_url: str, optical_url: str, token: str):
    try:
        uid, email = verify_token(token)
    except Exception as e:
        return json.dumps({"error": f"Authentication failed: {e}"})
        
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
            "mode": result["mode"]
        })
    except Exception as e:
        log_system_event("error", f"Prediction failed: {e}", {"user_id": uid})
        return json.dumps({"error": f"Inference failed: {e}"})

def fetch_live(lat: float, lng: float, date_start: str, date_end: str, token: str):
    try:
        uid, email = verify_token(token)
    except Exception as e:
        return json.dumps({"error": f"Authentication failed: {e}"})
        
    log_system_event("info", f"Live GEE fetch started for user {uid} at ({lat}, {lng})", {"email": email})
    
    import ee
    settings = get_settings()
    try:
        if not ee.data.is_initialized():
            if os.environ.get("GEE_CREDENTIALS_JSON"):
                import tempfile
                with tempfile.NamedTemporaryFile(mode="w", delete=False, suffix=".json") as f:
                    f.write(os.environ.get("GEE_CREDENTIALS_JSON"))
                    gee_path = f.name
                ee.Initialize(ee.ServiceAccountCredentials('', key_file=gee_path))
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
    except Exception as e:
        return json.dumps({"error": f"GEE fetch failed: {e}"})
        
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
            "mode": record["mode"]
        })
    except Exception as e:
        return json.dumps({"error": f"Inference failed: {e}"})

def upload_image(file_path: str, token: str):
    try:
        uid, email = verify_token(token)
    except Exception as e:
        return json.dumps({"error": f"Authentication failed: {e}"})
        
    import cloudinary
    import cloudinary.uploader
    from app.config import get_settings
    settings = get_settings()
    if settings.cloudinary_url:
        os.environ["CLOUDINARY_URL"] = settings.cloudinary_url
        
    try:
        response = cloudinary.uploader.upload(
            file_path,
            folder=f"aether-sar/uploads/{uid}",
            resource_type="image"
        )
        return json.dumps({"url": response.get("secure_url")})
    except Exception as exc:
        return json.dumps({"error": f"Cloudinary upload failed: {exc}"})

def get_history(limit: float, token: str):
    try:
        uid, email = verify_token(token)
    except Exception as e:
        return json.dumps({"error": f"Authentication failed: {e}"})
        
    from app.services.firebase_service import get_user_predictions
    items = get_user_predictions(uid, limit=int(limit))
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
    demo.launch(share=True)
