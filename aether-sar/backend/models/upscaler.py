"""Lightweight NumPy/PIL image upscaling and contrast enhancement for AETHER-SAR."""

from __future__ import annotations

import base64
import io

import numpy as np
from PIL import Image, ImageEnhance, ImageFilter


def enhance_image_base64(image_bytes: bytes) -> str:
    """Upscale a reconstructed PNG 4x using bicubic resampling, sharpening, and contrast boost."""
    from app.utils.security import open_safe_rgb_image

    img = open_safe_rgb_image(image_bytes)
    img = ImageEnhance.Color(img).enhance(1.4)

    upscaled = img.resize((img.width * 4, img.height * 4), Image.Resampling.BICUBIC)
    sharpened = upscaled.filter(ImageFilter.UnsharpMask(radius=1.5, percent=135, threshold=2))

    arr = np.asarray(sharpened, dtype=np.float32) / 255.0
    arr = np.clip((arr - 0.5) * 1.3 + 0.5, 0.0, 1.0)
    out_img = Image.fromarray((arr * 255.0).astype(np.uint8), mode="RGB")

    buffered = io.BytesIO()
    out_img.save(buffered, format="PNG")
    encoded = base64.b64encode(buffered.getvalue()).decode("utf-8")
    return f"data:image/png;base64,{encoded}"
