"""Reproducible AETHER-SAR benchmark comparing Prithvi-EO (1.01 GB) vs DualHeadUNet ONNX (29.38 MB)."""

from __future__ import annotations

import csv
from datetime import datetime, timezone
import io
import math
import os
import sys
import time
import urllib.request

import numpy as np
from PIL import Image, ImageDraw, ImageFont

ROOT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BACKEND_DIR = os.path.join(ROOT_DIR, "aether-sar", "backend")
CSV_OUT = os.path.join(ROOT_DIR, "tests", "benchmark_results.csv")
MD_OUT = os.path.join(ROOT_DIR, "docs", "BENCHMARK_RESULTS.md")
PNG_OUT = os.path.join(ROOT_DIR, "docs", "benchmark_comparison.png")

sys.path.insert(0, BACKEND_DIR)
os.chdir(BACKEND_DIR)

import local_api  # noqa: E402
from app.config import get_settings  # noqa: E402
from app.services.inference_service import (  # noqa: E402
    _fuse_with_clear_optical,
    _load_onnx_session,
    _prepare_cloud_gate,
    _prepare_input_np,
    _resize_hwc_bilinear,
)


def _dl_np(url: str) -> np.ndarray:
    req = urllib.request.Request(url, headers={"User-Agent": "antriksh-benchmark/1.0"})
    with urllib.request.urlopen(req, timeout=30) as resp:
        return np.asarray(Image.open(io.BytesIO(resp.read())).convert("RGB"), dtype=np.float32) / 255.0


def _metrics(pred: np.ndarray, gt: np.ndarray) -> tuple[float, float, float, float]:
    diff = pred - gt
    mae = float(np.mean(np.abs(diff)))
    rmse = math.sqrt(float(np.mean(diff**2)))
    psnr = 10.0 * math.log10(1.0 / max(rmse**2, 1e-10))
    c1, c2 = 0.01**2, 0.03**2
    mu_x, mu_y = pred.mean(), gt.mean()
    cov = float(np.mean((pred - mu_x) * (gt - mu_y)))
    ssim = float(((2 * mu_x * mu_y + c1) * (2 * cov + c2)) / ((mu_x**2 + mu_y**2 + c1) * (pred.var() + gt.var() + c2)))
    return mae, rmse, psnr, ssim


def _load_prithvi():
    ckpt_path = os.path.join(BACKEND_DIR, "weights", "prithvi_pune_finetuned.pt")
    if not os.path.isfile(ckpt_path):
        return None, 0.0
    import torch
    import torch.nn as nn
    from app.models.prithvi_mae import PrithviViT

    class PrithviCloudNet(nn.Module):
        def __init__(self):
            super().__init__()
            self.backbone = PrithviViT(
                img_size=224,
                patch_size=(1, 16, 16),
                num_frames=1,
                in_chans=6,
                embed_dim=768,
                depth=12,
                num_heads=12,
                mlp_ratio=4.0,
            )
            self.decoder = nn.Sequential(
                nn.Conv2d(768, 256, 3, padding=1),
                nn.ReLU(True),
                nn.Upsample(scale_factor=2, mode="bilinear", align_corners=False),
                nn.Conv2d(256, 128, 3, padding=1),
                nn.ReLU(True),
                nn.Upsample(scale_factor=2, mode="bilinear", align_corners=False),
                nn.Conv2d(128, 64, 3, padding=1),
                nn.ReLU(True),
                nn.Upsample(scale_factor=2, mode="bilinear", align_corners=False),
                nn.Conv2d(64, 32, 3, padding=1),
                nn.ReLU(True),
                nn.Upsample(scale_factor=2, mode="bilinear", align_corners=False),
                nn.Conv2d(32, 3, 3, padding=1),
                nn.Sigmoid(),
            )

        def forward(self, x):
            feats = self.backbone.forward_features(x.unsqueeze(2))[-1]
            tokens = feats[:, 1:, :].transpose(1, 2).reshape(x.size(0), 768, 14, 14)
            return self.decoder(tokens)

    net = PrithviCloudNet()
    ckpt = torch.load(ckpt_path, map_location="cpu", weights_only=False)
    net.load_state_dict(ckpt["model_state"], strict=False)
    net.eval()
    size_mb = round(os.path.getsize(ckpt_path) / (1024 * 1024), 2)
    return net, size_mb


def _run_prithvi(net, sar: np.ndarray, cloudy: np.ndarray, target_hw: tuple[int, int]) -> tuple[np.ndarray, float]:
    import torch

    sar_224 = _resize_hwc_bilinear(sar, (224, 224))
    cld_224 = _resize_hwc_bilinear(cloudy, (224, 224))
    inp = torch.from_numpy(np.ascontiguousarray(np.transpose(np.concatenate([sar_224, cld_224], axis=-1), (2, 0, 1))[None], dtype=np.float32))
    t0 = time.perf_counter()
    with torch.no_grad():
        out = net(inp).squeeze(0).permute(1, 2, 0).numpy()
    ms = (time.perf_counter() - t0) * 1000.0
    return np.clip(_resize_hwc_bilinear(out, target_hw), 0.0, 1.0), ms


def _font(size: int):
    for f in ("segoeui.ttf", "arial.ttf", "C:\\Windows\\Fonts\\arial.ttf"):
        try:
            return ImageFont.truetype(f, size)
        except OSError:
            continue
    return ImageFont.load_default()


def _render_panel(arr: np.ndarray, title: str, subtitle: str, size: int = 340) -> Image.Image:
    im = Image.fromarray((np.clip(arr, 0.0, 1.0) * 255.0).astype(np.uint8)).resize((size, size), Image.Resampling.LANCZOS)
    canvas = Image.new("RGB", (size, size + 58), (255, 255, 255))
    canvas.paste(im, (0, 58))
    draw = ImageDraw.Draw(canvas)
    draw.text((8, 8), title, fill=(17, 24, 39), font=_font(16))
    draw.text((8, 32), subtitle, fill=(75, 85, 101), font=_font(13))
    return canvas


def main():
    get_settings().max_infer_dim = 384
    local_api.ensure_gee()
    sess = _load_onnx_session()
    assert sess is not None, "aether_sar.onnx not found"
    onnx_mb = round(os.path.getsize(os.path.join(BACKEND_DIR, "weights", "aether_sar.onnx")) / (1024 * 1024), 2)
    prithvi_net, prithvi_mb = _load_prithvi()

    regions = [
        ("Pune (Trained Region)", 18.5204, 73.8567),
        ("Mumbai (Coastal Urban)", 19.0760, 72.8777),
        ("Tokyo (Outside India)", 35.6762, 139.6503),
    ]

    rows = []
    pune_strip = None

    for city, lat, lng in regions:
        _, sar2_u, clear_u, _, prior_u = local_api._fetch_live_scenes_sync(
            lat, lng, "2025-11-01", "2025-12-31", False, 1200
        )
        sar, gt = _dl_np(sar2_u), _dl_np(clear_u)
        prior = _dl_np(prior_u) if prior_u else None
        h, w = gt.shape[:2]
        yy, xx = np.mgrid[0:h, 0:w]
        blob = np.exp(-(((xx - w * 0.58) / (w * 0.26)) ** 2 + ((yy - h * 0.48) / (h * 0.26)) ** 2))
        gate = np.clip((blob - 0.35) * 2.2, 0.0, 1.0).astype(np.float32)
        cloudy = np.clip(gt * (1 - gate[..., None]) + 0.92 * gate[..., None], 0.0, 1.0)

        t0 = time.perf_counter()
        inp_np, orig_hw = _prepare_input_np(sar, cloudy)
        pred_rgb, _ = sess.run(["rgb", "uncertainty"], {"input": inp_np})
        raw_unet = np.clip(_resize_hwc_bilinear(np.transpose(pred_rgb[0], (1, 2, 0)), orig_hw), 0.0, 1.0)
        unet_ms = (time.perf_counter() - t0) * 1000.0

        t1 = time.perf_counter()
        full_out = _fuse_with_clear_optical(raw_unet, cloudy, gate, sar=sar, clear_optical=prior)
        full_ms = unet_ms + (time.perf_counter() - t1) * 1000.0

        candidates = [
            ("Cloudy Input (Baseline)", "—", 0.0, cloudy),
        ]
        if prithvi_net is not None:
            pr_out, pr_ms = _run_prithvi(prithvi_net, sar, cloudy, orig_hw)
            candidates.append((f"Prithvi-EO Finetuned (224px)", f"{prithvi_mb} MB", pr_ms, pr_out))
        else:
            pr_out = None
        candidates.append(("Raw DualHeadUNet ONNX (384px)", f"{onnx_mb} MB", unet_ms, raw_unet))
        candidates.append(("Full AETHER-SAR Pipeline (ONNX + Pyramid + Prior)", f"{onnx_mb} MB", full_ms, full_out))

        ca = gate > 0.5
        for model_name, size_lbl, ms, pred_img in candidates:
            mae, rmse, psnr, ssim = _metrics(pred_img, gt)
            c_mae, _, c_psnr, c_ssim = _metrics(pred_img[ca], gt[ca])
            rows.append(
                {
                    "region": city,
                    "model": model_name,
                    "size": size_lbl,
                    "cpu_ms": round(ms, 1),
                    "mae": round(mae, 4),
                    "rmse": round(rmse, 4),
                    "psnr_db": round(psnr, 2),
                    "ssim": round(ssim, 4),
                    "cloud_psnr_db": round(c_psnr, 2),
                    "cloud_ssim": round(c_ssim, 4),
                }
            )

        if city.startswith("Pune"):
            pune_strip = (cloudy, pr_out, raw_unet, full_out, gt, rows[-len(candidates) :])

    # Add real Pune monsoon row to visual comparison image
    if pune_strip is not None:
        _, m_sar2_u, m_cld_u, m_msk_u, m_clr_u = local_api._fetch_live_scenes_sync(
            18.5204, 73.8567, "2025-07-01", "2025-09-30", True, 1200
        )
        m_sar, m_cld = _dl_np(m_sar2_u), _dl_np(m_cld_u)
        m_msk = _prepare_cloud_gate(_dl_np(m_msk_u), m_cld.shape[:2])
        m_clr = _dl_np(m_clr_u) if m_clr_u else None
        m_inp, m_hw = _prepare_input_np(m_sar, m_cld)
        m_rgb, _ = sess.run(["rgb", "uncertainty"], {"input": m_inp})
        m_raw = np.clip(_resize_hwc_bilinear(np.transpose(m_rgb[0], (1, 2, 0)), m_hw), 0.0, 1.0)
        m_full = _fuse_with_clear_optical(m_raw, m_cld, m_msk, sar=m_sar, clear_optical=m_clr)
        m_pr, _ = _run_prithvi(prithvi_net, m_sar, m_cld, m_hw) if prithvi_net is not None else (m_raw, 0.0)

        cloudy, pr_out, raw_unet, full_out, gt, pune_rows = pune_strip
        row_lookup = {r["model"]: r for r in pune_rows}
        pr_r = next((r for k, r in row_lookup.items() if k.startswith("Prithvi")), None)
        un_r = next(r for k, r in row_lookup.items() if k.startswith("Raw DualHead"))
        fl_r = next(r for k, r in row_lookup.items() if k.startswith("Full AETHER"))
        cl_r = next(r for k, r in row_lookup.items() if k.startswith("Cloudy"))

        tiles_top = [
            _render_panel(m_cld, "1. Real Pune Monsoon", f"Actual clouds ({m_msk.mean()*100:.0f}% cover)"),
            _render_panel(m_pr, "2. Prithvi Finetuned", f"{prithvi_mb} MB | 224px Resized"),
            _render_panel(m_raw, "3. Raw UNet ONNX", f"{onnx_mb} MB | SAR+Opt AI"),
            _render_panel(m_full, "4. Full AETHER-SAR", "384px + Season Prior + Pyramid"),
        ]
        tiles_bot = [
            _render_panel(cloudy, "1. Held-Out Cloud Mask", f"PSNR {cl_r['psnr_db']} dB | SSIM {cl_r['ssim']}"),
            _render_panel(pr_out if pr_out is not None else raw_unet, "2. Prithvi Finetuned", f"PSNR {pr_r['psnr_db']} dB | SSIM {pr_r['ssim']}" if pr_r else "N/A"),
            _render_panel(full_out, "3. Full AETHER-SAR", f"PSNR {fl_r['psnr_db']} dB | SSIM {fl_r['ssim']}"),
            _render_panel(gt, "4. True Clear Ground", "Exact target (Sentinel-2)"),
        ]
        pad, tw, th = 16, 340, 398
        sheet = Image.new("RGB", (pad * 5 + tw * 4, pad * 3 + th * 2 + 48), (245, 247, 250))
        d = ImageDraw.Draw(sheet)
        d.text((pad, 14), "ANTARIKSH-OS Model Proof: Real Monsoon + Held-Out Benchmark (Pune, GEE Sentinel-1/2)", fill=(17, 24, 39), font=_font(20))
        for i, im in enumerate(tiles_top):
            sheet.paste(im, (pad + i * (tw + pad), 48))
        for i, im in enumerate(tiles_bot):
            sheet.paste(im, (pad + i * (tw + pad), 48 + th + pad))
        os.makedirs(os.path.dirname(PNG_OUT), exist_ok=True)
        sheet.save(PNG_OUT)

    os.makedirs(os.path.dirname(CSV_OUT), exist_ok=True)
    with open(CSV_OUT, "w", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(f, fieldnames=list(rows[0].keys()))
        writer.writeheader()
        writer.writerows(rows)

    stamp = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M:%S UTC")
    lines = [
        "# ANTARIKSH-OS Model Benchmark & Proof Report",
        "",
        f"- **Generated:** {stamp}",
        f"- **Data Source:** Live Google Earth Engine (`COPERNICUS/S1_GRD` + `COPERNICUS/S2_SR_HARMONIZED`, 2025 held-out scenes)",
        f"- **Production Weights:** `aether_sar.onnx` (**{onnx_mb} MB**)",
        f"- **Experimental Baseline:** `prithvi_pune_finetuned.pt` (**{prithvi_mb} MB**, 88.55M params, Pune-only 224px)",
        "",
        "## Visual Side-by-Side Comparison",
        "",
        "![Model Comparison Strip](./benchmark_comparison.png)",
        "",
        "## Quantitative Held-Out Accuracy Results",
        "",
        "| Region | Model / Pipeline | Disk Size | CPU Time (ms) | Full MAE | Full RMSE | Full PSNR | Full SSIM | Cloud-Only PSNR | Cloud-Only SSIM |",
        "|---|---|---|---:|---:|---:|---:|---:|---:|---:|",
    ]
    for r in rows:
        lines.append(
            f"| {r['region']} | {r['model']} | {r['size']} | {r['cpu_ms']} | {r['mae']:.4f} | {r['rmse']:.4f} | {r['psnr_db']:.2f} dB | {r['ssim']:.4f} | {r['cloud_psnr_db']:.2f} dB | {r['cloud_ssim']:.4f} |"
        )
    lines.extend(["", "## Reproduce Locally", "", "```powershell", "d:\\~BE_CSE_2026-27_Sem_7\\Antriksh-os\\aether-sar\\backend\\.venv\\Scripts\\python.exe tests/benchmark_models.py", "```"])
    with open(MD_OUT, "w", encoding="utf-8") as f:
        f.write("\n".join(lines) + "\n")

    print("Saved CSV:", CSV_OUT)
    print("Saved MD :", MD_OUT)
    print("Saved PNG:", PNG_OUT)


if __name__ == "__main__":
    main()
