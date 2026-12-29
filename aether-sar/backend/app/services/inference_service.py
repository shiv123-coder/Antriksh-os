"""ONNX Runtime (with optional PyTorch fallback) inference pipeline for AETHER-SAR."""

from __future__ import annotations

import asyncio
import logging
import uuid
from functools import lru_cache
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

from app.config import get_settings
from app.services.firebase_service import download_image, upload_image_array
from app.utils.colormap import uncertainty_to_rgb


@lru_cache
def _load_onnx_session():
    """Load exported DualHeadUNet ONNX model for low-memory CPU inference."""
    try:
        import onnxruntime as ort
    except ImportError:
        return None

    settings = get_settings()
    candidates = [
        Path(settings.model_weights_path).with_suffix(".onnx"),
        Path(settings.model_weights_fallback_path).with_suffix(".onnx"),
        Path("./weights/aether_sar.onnx"),
        Path("./aether_sar.onnx"),
    ]
    onnx_path = next((p for p in candidates if p.is_file()), None)
    if onnx_path is None:
        return None

    try:
        logging.info(f"Loading AETHER-SAR ONNX model from {onnx_path}...")
        sess_opts = ort.SessionOptions()
        sess_opts.intra_op_num_threads = 1
        sess_opts.inter_op_num_threads = 1
        sess_opts.enable_cpu_mem_arena = False
        session = ort.InferenceSession(
            str(onnx_path),
            sess_options=sess_opts,
            providers=["CPUExecutionProvider"],
        )
        logging.info("ONNX Runtime session initialized successfully.")
        return session
    except Exception as exc:
        logging.error(f"Failed to load ONNX model: {exc}")
        return None


@lru_cache
def _load_torch_model():
    """Optional PyTorch fallback when ONNX weights are absent locally."""
    try:
        import torch
        from app.models.aether_sar_model import DualHeadUNet
    except ImportError:
        return None, "cpu"

    settings = get_settings()
    device = ("cuda" if torch.cuda.is_available() else "cpu") if settings.device == "auto" else settings.device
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
        checkpoint = torch.load(pt_path, map_location=device, weights_only=True)
        if isinstance(checkpoint, dict) and "model_state_dict" in checkpoint:
            model.load_state_dict(checkpoint["model_state_dict"])
        elif isinstance(checkpoint, dict) and "model_state" in checkpoint:
            model.load_state_dict(checkpoint["model_state"])
        else:
            model.load_state_dict(checkpoint)
        model = model.to(device)
        model.eval()
        logging.info("DualHeadUNet PyTorch fallback loaded successfully.")
        return model, device
    except Exception as exc:
        logging.error(f"Failed to load DualHeadUNet PyTorch model: {exc}")
        return None, device


def _align_sar_channels(sar: np.ndarray) -> np.ndarray:
    """Map single-band grayscale VV inputs to the trained [VV, 0, VH-approx] layout."""
    if np.allclose(sar[..., 0], sar[..., 1], atol=0.02) and np.allclose(sar[..., 1], sar[..., 2], atol=0.02):
        vv = sar[..., :1]
        return np.concatenate([vv, np.zeros_like(vv), np.clip(vv * 0.65, 0.0, 1.0)], axis=-1)
    return sar


def _resize_hwc_bilinear(arr: np.ndarray, target_hw: tuple[int, int]) -> np.ndarray:
    """Resize float32 [H, W, C] array with exact float bilinear interpolation without PyTorch."""
    target_h, target_w = target_hw
    if arr.shape[:2] == (target_h, target_w):
        return arr.astype(np.float32, copy=False)
    channels = []
    for c in range(arr.shape[2]):
        plane = np.ascontiguousarray(arr[..., c], dtype=np.float32)
        resized = Image.fromarray(plane, mode="F").resize((target_w, target_h), Image.Resampling.BILINEAR)
        channels.append(np.asarray(resized, dtype=np.float32))
    return np.stack(channels, axis=-1)


def _prepare_input_np(sar: np.ndarray, optical: np.ndarray) -> tuple[np.ndarray, tuple[int, int]]:
    """Prepare [1, 6, H, W] float32 input aligned to multiples of 8 (up to max_infer_dim)."""
    max_dim = max(64, int(get_settings().max_infer_dim))
    orig_h, orig_w = optical.shape[:2]
    scale = min(1.0, float(max_dim) / max(orig_h, orig_w))
    target_h = max(64, int(round((orig_h * scale) / 8.0)) * 8)
    target_w = max(64, int(round((orig_w * scale) / 8.0)) * 8)

    sar_resized = _resize_hwc_bilinear(_align_sar_channels(sar), (target_h, target_w))
    opt_resized = _resize_hwc_bilinear(optical, (target_h, target_w))

    stacked = np.concatenate([sar_resized, opt_resized], axis=-1)
    chw = np.transpose(stacked, (2, 0, 1))
    return np.ascontiguousarray(chw[np.newaxis, ...], dtype=np.float32), (orig_h, orig_w)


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

        normalized_texture = (sar_texture / (np.mean(sar_texture) + 1e-5)) ** 1.3
        vibrant_color = np.clip(base_color * 1.15, 0, 1)
        realistic_sar = vibrant_color * np.clip(normalized_texture, 0.2, 2.5)
        cloud_free = optical * (1 - cloud_mask) + realistic_sar * cloud_mask

        mean_cf = np.mean(cloud_free, axis=(0, 1), keepdims=True)
        cloud_free = (cloud_free - mean_cf) * 1.15 + mean_cf

    rng = np.random.default_rng(42)
    uncertainty = cloud_mask.squeeze(-1) * 0.85 + rng.uniform(0.0, 0.1, size=cloud_mask.shape[:2])
    return np.clip(cloud_free, 0, 1), np.clip(uncertainty, 0, 1)


def _prepare_cloud_gate(mask_rgb: np.ndarray, target_hw: tuple[int, int]) -> np.ndarray:
    """Convert Sentinel-2 cloud probability image into a feathered [0, 1] fusion gate."""
    gray = mask_rgb.mean(axis=-1)
    img = Image.fromarray((np.clip(gray, 0.0, 1.0) * 255.0).astype(np.uint8), mode="L")
    if img.size != (target_hw[1], target_hw[0]):
        img = img.resize((target_hw[1], target_hw[0]), Image.Resampling.BILINEAR)
    feathered = img.filter(ImageFilter.MaxFilter(5)).filter(ImageFilter.GaussianBlur(radius=4))
    return np.clip(np.asarray(feathered, dtype=np.float32) / 255.0, 0.0, 1.0)


def _sharpen_cloud_infill(image: np.ndarray, cloud_mask: np.ndarray) -> np.ndarray:
    """Apply subtle unsharp contrast strictly inside radar-reconstructed patches."""
    pil_img = Image.fromarray((np.clip(image, 0.0, 1.0) * 255.0).astype(np.uint8), mode="RGB")
    sharp = np.asarray(
        pil_img.filter(ImageFilter.UnsharpMask(radius=1.1, percent=135, threshold=2)),
        dtype=np.float32,
    ) / 255.0
    w = np.clip(cloud_mask * 0.8, 0.0, 0.8)[..., np.newaxis]
    return np.clip((1.0 - w) * image + w * sharp, 0.0, 1.0)


def _blur_array(arr: np.ndarray, radius: float) -> np.ndarray:
    """Apply PIL Gaussian blur on [0, 1] float32 gray [H, W] or RGB [H, W, 3] arrays."""
    clipped = np.clip(arr, 0.0, 1.0)
    mode = "L" if clipped.ndim == 2 else "RGB"
    img = Image.fromarray((clipped * 255.0).astype(np.uint8), mode=mode)
    return np.asarray(img.filter(ImageFilter.GaussianBlur(radius=radius)), dtype=np.float32) / 255.0


def _laplacian_pyramid_blend(foreground: np.ndarray, background: np.ndarray, mask: np.ndarray) -> np.ndarray:
    """Multi-scale 3-band Gaussian/Laplacian blend for seamless cloud borders."""
    fg_g1, fg_g2 = _blur_array(foreground, 2.0), _blur_array(foreground, 8.0)
    bg_g1, bg_g2 = _blur_array(background, 2.0), _blur_array(background, 8.0)

    m0 = np.clip((mask - 0.10) / 0.85, 0.0, 1.0)[..., np.newaxis]
    m1 = _blur_array(mask, 3.0)[..., np.newaxis]
    m2 = _blur_array(mask, 9.0)[..., np.newaxis]

    fine = (foreground - fg_g1) * m0 + (background - bg_g1) * (1.0 - m0)
    mid = (fg_g1 - fg_g2) * m1 + (bg_g1 - bg_g2) * (1.0 - m1)
    coarse = fg_g2 * m2 + bg_g2 * (1.0 - m2)
    return np.clip(fine + mid + coarse, 0.0, 1.0)


def _fuse_with_clear_optical(
    pred_rgb: np.ndarray,
    optical: np.ndarray,
    cloud_mask: np.ndarray,
    sar: np.ndarray | None = None,
    clear_optical: np.ndarray | None = None,
) -> np.ndarray:
    """Preserve crisp clear-sky pixels and pyramid-blend season-aligned SAR-modulated infill into clouds."""
    clear = cloud_mask < 0.12
    has_clear = float(clear.mean()) >= 0.12
    matched = pred_rgb.copy()
    ref_img = optical if has_clear else clear_optical
    ref_mask = clear if has_clear else np.ones(cloud_mask.shape, dtype=bool)
    if ref_img is not None:
        for c in range(3):
            shift = float(np.median(ref_img[..., c][ref_mask]) - np.median(pred_rgb[..., c][ref_mask]))
            matched[..., c] = np.clip(pred_rgb[..., c] + 0.9 * shift, 0.0, 1.0)

    infill = matched
    if clear_optical is not None:
        aligned_prior = clear_optical.copy()
        if has_clear:
            for c in range(3):
                src_vals = clear_optical[..., c][clear]
                dst_vals = optical[..., c][clear]
                gain = float(np.clip(float(np.std(dst_vals)) / max(float(np.std(src_vals)), 1e-3), 0.7, 1.45))
                aligned_prior[..., c] = np.clip(
                    (clear_optical[..., c] - float(np.median(src_vals))) * gain + float(np.median(dst_vals)),
                    0.0,
                    1.0,
                )

        prior_detail = aligned_prior - _blur_array(aligned_prior, 2.0)

        sar_mod: np.ndarray | float = 1.0
        if sar is not None:
            sar_smooth = _blur_array(sar[..., 0], 1.0)
            sar_gain = sar_smooth / max(float(np.median(sar_smooth)), 0.15)
            sar_mod = np.clip(0.92 + 0.08 * sar_gain, 0.90, 1.10)[..., np.newaxis]

        infill = np.clip(
            (0.18 * matched + 0.82 * aligned_prior) * sar_mod + 0.30 * prior_detail,
            0.0,
            1.0,
        )

    fused = _laplacian_pyramid_blend(infill, optical, cloud_mask)
    return _sharpen_cloud_infill(fused, cloud_mask)


def _run_model_and_upload(
    sar: np.ndarray,
    optical: np.ndarray,
    clear_optical: np.ndarray | None,
    prefix: str,
    cloud_mask: np.ndarray | None = None,
) -> tuple[str, str, bool]:
    """Run ONNX/PyTorch/mock inference and upload outputs (CPU/sync bound)."""
    used_model = False
    session = _load_onnx_session()

    if session is not None:
        try:
            logging.info("Running DualHeadUNet ONNX live inference")
            inp_np, (orig_h, orig_w) = _prepare_input_np(sar, optical)
            pred_rgb_t, pred_unc_t = session.run(["rgb", "uncertainty"], {"input": inp_np})
            pred_rgb_hwc = _resize_hwc_bilinear(np.transpose(pred_rgb_t[0], (1, 2, 0)), (orig_h, orig_w))
            pred_unc_hwc = _resize_hwc_bilinear(np.transpose(pred_unc_t[0], (1, 2, 0)), (orig_h, orig_w))

            cloud_free = np.clip(pred_rgb_hwc, 0.0, 1.0)
            if cloud_mask is not None:
                cloud_free = _fuse_with_clear_optical(
                    cloud_free, optical, cloud_mask, sar=sar, clear_optical=clear_optical
                )
            unc_map = pred_unc_hwc.mean(axis=-1)
            u_lo = float(np.percentile(unc_map, 1.0))
            u_hi = float(np.percentile(unc_map, 99.5))
            uncertainty = np.clip((unc_map - u_lo) / max(u_hi - u_lo, 1e-6), 0.0, 1.0)
            used_model = True
        except Exception as err:
            logging.warning(f"ONNX inference failed, trying fallback: {err}")

    if not used_model:
        model, device = _load_torch_model()
        if model is not None:
            try:
                import torch
                import torch.nn.functional as F

                logging.info("Running DualHeadUNet PyTorch fallback inference")
                inp_np, (orig_h, orig_w) = _prepare_input_np(sar, optical)
                inp_tensor = torch.from_numpy(inp_np).to(device)
                with torch.no_grad():
                    pred_rgb, pred_uncertainty = model(inp_tensor)

                if pred_rgb.shape[-2:] != (orig_h, orig_w):
                    pred_rgb = F.interpolate(pred_rgb, size=(orig_h, orig_w), mode="bilinear", align_corners=False)
                    pred_uncertainty = F.interpolate(pred_uncertainty, size=(orig_h, orig_w), mode="bilinear", align_corners=False)

                cloud_free = np.clip(pred_rgb.squeeze(0).permute(1, 2, 0).cpu().numpy(), 0.0, 1.0)
                if cloud_mask is not None:
                    cloud_free = _fuse_with_clear_optical(
                        cloud_free, optical, cloud_mask, sar=sar, clear_optical=clear_optical
                    )
                unc_map = pred_uncertainty.squeeze(0).mean(dim=0).cpu().numpy()
                u_lo = float(np.percentile(unc_map, 1.0))
                u_hi = float(np.percentile(unc_map, 99.5))
                uncertainty = np.clip((unc_map - u_lo) / max(u_hi - u_lo, 1e-6), 0.0, 1.0)
                used_model = True
            except Exception as err:
                logging.warning(f"PyTorch fallback inference failed, falling back to mock blend: {err}")

    if not used_model:
        cloud_free, uncertainty = _mock_forward(sar, optical, clear_optical)

    uncertainty_rgb = uncertainty_to_rgb(uncertainty)
    cloud_free_url = upload_image_array(cloud_free, prefix, "cloud_free.png")
    uncertainty_url = upload_image_array(uncertainty_rgb, prefix, "uncertainty.png")
    return cloud_free_url, uncertainty_url, used_model


async def run_inference(
    sar_url: str,
    optical_url: str,
    user_id: str,
    clear_url: str | None = None,
    sar_model_url: str | None = None,
    cloud_mask_url: str | None = None,
) -> dict[str, str]:
    import anyio

    tasks = [
        download_image(sar_model_url or sar_url),
        download_image(optical_url),
    ]
    if clear_url:
        tasks.append(download_image(clear_url))
    if cloud_mask_url:
        tasks.append(download_image(cloud_mask_url))

    fetched = await asyncio.gather(*tasks, return_exceptions=True)
    if isinstance(fetched[0], Exception):
        raise fetched[0]
    if isinstance(fetched[1], Exception):
        raise fetched[1]
    sar, optical = fetched[0], fetched[1]

    idx = 2
    clear_optical = None
    if clear_url:
        res = fetched[idx]
        idx += 1
        if isinstance(res, Exception):
            logging.warning(f"Seasonal clear prior download skipped: {res}")
        else:
            clear_optical = res

    cloud_mask = None
    if cloud_mask_url:
        res = fetched[idx]
        if isinstance(res, Exception):
            logging.warning(f"Cloud mask download skipped: {res}")
        else:
            cloud_mask = _prepare_cloud_gate(res, optical.shape[:2])

    run_id = str(uuid.uuid4())[:8]
    prefix = f"aether-sar/outputs/{user_id}/{run_id}"

    cloud_free_url, uncertainty_url, used_model = await anyio.to_thread.run_sync(
        _run_model_and_upload,
        sar,
        optical,
        clear_optical,
        prefix,
        cloud_mask,
    )

    return {
        "cloud_free_url": cloud_free_url,
        "uncertainty_url": uncertainty_url,
        "run_id": run_id,
        "mode": "model" if used_model else "mock",
    }
