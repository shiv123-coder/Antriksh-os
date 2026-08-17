"""AETHER-SAR FastAPI application entry point."""

from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api import admin, predict
from app.config import get_settings


@asynccontextmanager
async def lifespan(app: FastAPI):
    settings = get_settings()
    app.state.settings = settings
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
