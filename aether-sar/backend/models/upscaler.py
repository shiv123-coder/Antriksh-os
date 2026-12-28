"""Lightweight NumPy/PIL image upscaling and natural enhancement for AETHER-SAR."""

from __future__ import annotations

import base64
import io

import numpy as np
from PIL import Image, ImageEnhance, ImageFilter


MAX_UPSCALE_DIM = 2048


def enhance_image_base64(image_bytes: bytes) -> str:
    """Upscale a reconstructed PNG 4x using bicubic resampling, sharpening, and subtle contrast boost."""
    img = Image.open(io.BytesIO(image_bytes)).convert("RGB")
    img = ImageEnhance.Color(img).enhance(1.12)

    scale = min(4.0, MAX_UPSCALE_DIM / max(img.width, img.height, 1))
    target_w = max(1, round(img.width * scale))
    target_h = max(1, round(img.height * scale))
    upscaled = img.resize((target_w, target_h), Image.Resampling.BICUBIC)
    sharpened = upscaled.filter(ImageFilter.UnsharpMask(radius=1.2, percent=140, threshold=2))

    arr = np.asarray(sharpened, dtype=np.float32) / 255.0
    arr = np.clip((arr - 0.5) * 1.12 + 0.5, 0.0, 1.0)
    out_img = Image.fromarray((arr * 255.0).astype(np.uint8), mode="RGB")

    buffered = io.BytesIO()
    out_img.save(buffered, format="PNG")
    encoded = base64.b64encode(buffered.getvalue()).decode("utf-8")
    return f"data:image/png;base64,{encoded}"
