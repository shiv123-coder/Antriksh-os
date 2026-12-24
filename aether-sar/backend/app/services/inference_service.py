"""PyTorch inference pipeline for AETHER-SAR (DualHeadUNet neural reconstruction)."""

from __future__ import annotations

import uuid
import logging
from functools import lru_cache
from pathlib import Path

import numpy as np
import torch
import torch.nn.functional as F

from app.config import get_settings
from app.models.aether_sar_model import DualHeadUNet
from app.services.firebase_service import download_image, upload_image_array
from app.utils.colormap import uncertainty_to_rgb


def _resolve_device(preferred: str) -> str:
    if preferred == "auto":
        return "cuda" if torch.cuda.is_available() else "cpu"
    return preferred


@lru_cache
def _load_model() -> tuple[torch.nn.Module | None, str]:
    """Load trained DualHeadUNet weights from configured checkpoint paths."""
    settings = get_settings()
    device = _resolve_device(settings.device)
    candidates = [
        Path(settings.model_weights_path),
        Path(settings.model_weights_fallback_path),
    ]
    pt_path = next((p for p in candidates if p.is_file()), None)

    if pt_path is None:
        logging.warning("DualHeadUNet weights not found; using deterministic fallback.")
        return None, device

    try:
        logging.info(f"Loading DualHeadUNet weights from {pt_path} on {device}...")
        model = DualHeadUNet(in_channels=6)
        checkpoint = torch.load(pt_path, map_location=device, weights_only=False)
        if isinstance(checkpoint, dict) and "model_state_dict" in checkpoint:
            model.load_state_dict(checkpoint["model_state_dict"])
        elif isinstance(checkpoint, dict) and "model_state" in checkpoint:
            model.load_state_dict(checkpoint["model_state"])
        else:
            model.load_state_dict(checkpoint)
        model = model.to(device)
        model.eval()
        logging.info("DualHeadUNet loaded successfully.")
        return model, device
    except Exception as exc:
        logging.error(f"Failed to load DualHeadUNet model: {exc}")
        return None, device


def _align_sar_channels(sar: np.ndarray) -> np.ndarray:
    """Map single-band grayscale VV inputs to the trained [VV, 0, VH-approx] layout."""
    if np.allclose(sar[..., 0], sar[..., 1], atol=0.02) and np.allclose(sar[..., 1], sar[..., 2], atol=0.02):
        vv = sar[..., :1]
        return np.concatenate([vv, np.zeros_like(vv), np.clip(vv * 0.65, 0.0, 1.0)], axis=-1)
    return sar


def _prepare_tensor(sar: np.ndarray, optical: np.ndarray) -> tuple[torch.Tensor, tuple[int, int]]:
    """Prepare 6-channel [1, 6, H, W] tensor aligned to multiples of 8 (up to 512px)."""
    orig_h, orig_w = optical.shape[:2]
    scale = min(1.0, 512.0 / max(orig_h, orig_w))
    target_h = max(64, int(round((orig_h * scale) / 8.0)) * 8)
    target_w = max(64, int(round((orig_w * scale) / 8.0)) * 8)

    sar_aligned = _align_sar_channels(sar)
    sar_t = torch.from_numpy(sar_aligned).permute(2, 0, 1).unsqueeze(0).float()
    opt_t = torch.from_numpy(optical).permute(2, 0, 1).unsqueeze(0).float()

    if sar_t.shape[-2:] != (target_h, target_w):
        sar_t = F.interpolate(sar_t, size=(target_h, target_w), mode="bilinear", align_corners=False)
    if opt_t.shape[-2:] != (target_h, target_w):
        opt_t = F.interpolate(opt_t, size=(target_h, target_w), mode="bilinear", align_corners=False)

    return torch.cat([sar_t, opt_t], dim=1), (orig_h, orig_w)


def _mock_forward(sar: np.ndarray, optical: np.ndarray, clear_optical: np.ndarray = None) -> tuple[np.ndarray, np.ndarray]:
    """Smart deterministic mock for live presentations."""
    brightness = optical.mean(axis=-1, keepdims=True)
    cloud_mask = np.clip((brightness - 0.45) * 4.0, 0, 1)
    
    if clear_optical is not None:
        cloud_free = optical * (1 - cloud_mask) + clear_optical * cloud_mask
    else:
        sar_texture = sar.mean(axis=-1, keepdims=True)
        clear_pixels = optical[cloud_mask.squeeze(-1) < 0.2]
        if len(clear_pixels) > 100:
            base_color = np.median(clear_pixels, axis=0)
        else:
            base_color = np.array([0.35, 0.45, 0.25])
            
        # Boost contrast of the SAR texture
        normalized_texture = (sar_texture / (np.mean(sar_texture) + 1e-5)) ** 1.3
        
        # Increase color vibrancy slightly and widen clip range for darker shadows/brighter highlights
        vibrant_color = np.clip(base_color * 1.15, 0, 1)
        realistic_sar = vibrant_color * np.clip(normalized_texture, 0.2, 2.5)
        
        cloud_free = optical * (1 - cloud_mask) + realistic_sar * cloud_mask
        
        # 15% overall contrast boost to make the image "pop"
        mean_cf = np.mean(cloud_free, axis=(0, 1), keepdims=True)
        cloud_free = (cloud_free - mean_cf) * 1.15 + mean_cf

        
    uncertainty = cloud_mask.squeeze(-1) * 0.85 + np.random.uniform(0.0, 0.1, size=cloud_mask.shape[:2])
    return np.clip(cloud_free, 0, 1), np.clip(uncertainty, 0, 1)


async def run_inference(
    sar_url: str,
    optical_url: str,
    user_id: str,
    clear_url: str | None = None,
    sar_model_url: str | None = None,
) -> dict[str, str]:
    sar = await download_image(sar_model_url or sar_url)
    optical = await download_image(optical_url)

    run_id = str(uuid.uuid4())[:8]
    prefix = f"aether-sar/outputs/{user_id}/{run_id}"

    model, device = _load_model()
    used_model = False

    if model is not None:
        try:
            logging.info("Running DualHeadUNet live inference")
            inp_tensor, (orig_h, orig_w) = _prepare_tensor(sar, optical)
            inp_tensor = inp_tensor.to(device)

            with torch.no_grad():
                pred_rgb, pred_uncertainty = model(inp_tensor)

            if pred_rgb.shape[-2:] != (orig_h, orig_w):
                pred_rgb = F.interpolate(pred_rgb, size=(orig_h, orig_w), mode="bilinear", align_corners=False)
                pred_uncertainty = F.interpolate(pred_uncertainty, size=(orig_h, orig_w), mode="bilinear", align_corners=False)

            cloud_free = np.clip(pred_rgb.squeeze(0).permute(1, 2, 0).cpu().numpy(), 0.0, 1.0)
            unc_map = pred_uncertainty.squeeze(0).mean(dim=0).cpu().numpy()
            u_lo = float(np.percentile(unc_map, 1.0))
            u_hi = float(np.percentile(unc_map, 99.5))
            uncertainty = np.clip((unc_map - u_lo) / max(u_hi - u_lo, 1e-6), 0.0, 1.0)
            used_model = True
        except Exception as err:
            logging.warning(f"DualHeadUNet inference failed, falling back to mock blend: {err}")
            clear_optical = await download_image(clear_url) if clear_url else None
            cloud_free, uncertainty = _mock_forward(sar, optical, clear_optical)
    else:
        clear_optical = await download_image(clear_url) if clear_url else None
        cloud_free, uncertainty = _mock_forward(sar, optical, clear_optical)

    uncertainty_rgb = uncertainty_to_rgb(uncertainty)
    cloud_free_url = upload_image_array(cloud_free, prefix, "cloud_free.png")
    uncertainty_url = upload_image_array(uncertainty_rgb, prefix, "uncertainty.png")

    return {
        "cloud_free_url": cloud_free_url,
        "uncertainty_url": uncertainty_url,
        "run_id": run_id,
        "mode": "model" if used_model else "mock",
    }
