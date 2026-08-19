import spaces

@spaces.GPU
def dummy_gpu():
    pass

"""AETHER-SAR FastAPI application entry point."""

from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api import admin, predict
from app.config import get_settings


@asynccontextmanager
async def lifespan(app: FastAPI):
    settings = get_settings()
    try:
        import ee
        import os
        if os.path.exists(settings.gee_credentials_path):
            ee.Initialize(ee.ServiceAccountCredentials(
                '', key_file=settings.gee_credentials_path
            ))
            print("Google Earth Engine initialized successfully.")
        else:
            print(f"GEE credentials not found at {settings.gee_credentials_path}. Skipping GEE initialization.")
    except Exception as e:
        print(f"Failed to initialize Google Earth Engine: {e}")
        
    try:
        import cloudinary
        if settings.cloudinary_url:
            import urllib.parse
            parsed = urllib.parse.urlparse(settings.cloudinary_url)
            cloudinary.config(
                cloud_name=parsed.hostname,
                api_key=parsed.username,
                api_secret=parsed.password
            )
            print("Cloudinary initialized successfully.")
        else:
            print("Cloudinary URL not found. Skipping Cloudinary initialization.")
    except Exception as e:
        print(f"Failed to initialize Cloudinary: {e}")
        
    yield


app = FastAPI(
    title="AETHER-SAR API",
    description="Radar-guided optical cloud removal with epistemic uncertainty — ANTARIKSH-OS",
    version="1.0.0",
    lifespan=lifespan,
)

settings = get_settings()
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type"],
)

app.include_router(predict.router)
app.include_router(admin.router)


@app.get("/")
async def root():
    return {
        "module": "AETHER-SAR",
        "platform": "ANTARIKSH-OS",
        "docs": "/docs",
    }
