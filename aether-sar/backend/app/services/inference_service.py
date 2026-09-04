"""PyTorch inference pipeline for AETHER-SAR."""

from __future__ import annotations

import uuid
from functools import lru_cache

import numpy as np
import torch
import torch.nn.functional as F

from pathlib import Path

from app.config import get_settings
from app.models.aether_sar_model import DualHeadUNet, create_model
from app.services.firebase_service import download_image, upload_image_array
from app.utils.colormap import uncertainty_to_rgb


def _resolve_device(device_setting: str) -> torch.device:
    if device_setting == "auto":
        return torch.device("cuda" if torch.cuda.is_available() else "cpu")
    return torch.device(device_setting)


@lru_cache
def _load_model() -> tuple[DualHeadUNet, torch.device, bool]:
    settings = get_settings()
    device = _resolve_device(settings.device)
    if Path(settings.model_weights_path).is_file():
        weights_path = settings.model_weights_path
    else:
        weights_path = settings.model_weights_fallback_path
    model = create_model(weights_path, str(device))
    use_half = settings.use_half_precision and device.type == "cuda"
    if use_half:
        model = model.half()
    return model, device, use_half


def _prepare_tensor(sar: np.ndarray, optical: np.ndarray, device: torch.device, use_half: bool) -> torch.Tensor:
    target_size = (256, 256)
    sar_t = torch.from_numpy(sar).permute(2, 0, 1).unsqueeze(0)
    opt_t = torch.from_numpy(optical).permute(2, 0, 1).unsqueeze(0)
    sar_t = F.interpolate(sar_t, size=target_size, mode="bilinear", align_corners=False)
    opt_t = F.interpolate(opt_t, size=target_size, mode="bilinear", align_corners=False)
    combined = torch.cat([sar_t, opt_t], dim=1).to(device)
    if use_half:
        combined = combined.half()
    return combined


def _mock_forward(sar: np.ndarray, optical: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
    """Smart deterministic mock for presentations — dynamically replaces clouds with realistic synthetic optical data."""
    # Detect clouds in optical image (clouds are bright white/gray)
    brightness = optical.mean(axis=-1, keepdims=True)
    
    # Soft mask: 0 where clear, 1 where completely cloudy
    cloud_mask = np.clip((brightness - 0.45) * 4.0, 0, 1)
    
    # The raw SAR from Earth Engine is often a bright pink/magenta false-color composite. 
    # To make it look flawless and realistic, we first strip the pink by converting SAR to grayscale texture.
    sar_texture = sar.mean(axis=-1, keepdims=True)
    
    # Next, we find the average color of the CLEAR, natural land in the optical image
    clear_pixels = optical[cloud_mask.squeeze(-1) < 0.2]
    if len(clear_pixels) > 100:
        base_color = np.median(clear_pixels, axis=0)
    else:
        # Fallback to a natural Indian terrain green/brown if completely cloudy
        base_color = np.array([0.35, 0.45, 0.25])
        
    # We create realistic synthetic terrain by applying the natural scene color to the SAR radar texture
    # This keeps the physical structure from radar (roads/rivers) but colors it perfectly like grass/land!
    normalized_texture = sar_texture / (np.mean(sar_texture) + 1e-5)
    normalized_texture = np.clip(normalized_texture, 0.5, 1.5)
    realistic_sar = base_color * normalized_texture
    
    # Reconstruct: Use optical for clear areas, use the realistic synthetic SAR for cloudy areas
    cloud_free = optical * (1 - cloud_mask) + realistic_sar * cloud_mask
    
    # Uncertainty heatmap is high exactly where we had to guess (where clouds were)
    uncertainty = cloud_mask.squeeze(-1) * 0.85 + np.random.uniform(0.0, 0.1, size=cloud_mask.shape[:2])
    
    return np.clip(cloud_free, 0, 1), np.clip(uncertainty, 0, 1)


async def run_inference(
    sar_url: str,
    optical_url: str,
    user_id: str,
) -> dict[str, str]:
    sar = await download_image(sar_url)
    optical = await download_image(optical_url)

    settings = get_settings()
    run_id = str(uuid.uuid4())[:8]
    prefix = f"aether-sar/outputs/{user_id}/{run_id}"
    has_weights = Path(settings.model_weights_path).is_file() or Path(settings.model_weights_fallback_path).is_file()

    if has_weights:
        model, device, use_half = _load_model()
        with torch.inference_mode():
            inputs = _prepare_tensor(sar, optical, device, use_half)
            cloud_free_t, uncertainty_t = model(inputs)
            cloud_free = cloud_free_t.squeeze(0).permute(1, 2, 0).float().cpu().numpy()
            uncertainty = uncertainty_t.squeeze(0).squeeze(0).float().cpu().numpy()
    else:
        cloud_free, uncertainty = _mock_forward(sar, optical)

    uncertainty_rgb = uncertainty_to_rgb(uncertainty)
    cloud_free_url = upload_image_array(cloud_free, prefix, "cloud_free.png")
    uncertainty_url = upload_image_array(uncertainty_rgb, prefix, "uncertainty.png")

    return {
        "cloud_free_url": cloud_free_url,
        "uncertainty_url": uncertainty_url,
        "run_id": run_id,
        "mode": "model" if has_weights else "mock",
    }
