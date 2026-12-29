# ANTARIKSH-OS Model Benchmark & Proof Report

- **Generated:** 2026-12-29 11:13:55 UTC
- **Data Source:** Live Google Earth Engine (`COPERNICUS/S1_GRD` + `COPERNICUS/S2_SR_HARMONIZED`, 2025 held-out scenes)
- **Production Weights:** `aether_sar.onnx` (**29.38 MB**)
- **Experimental Baseline:** `prithvi_pune_finetuned.pt` (**1012.38 MB**, 88.55M params, Pune-only 224px)

## Visual Side-by-Side Comparison

![Model Comparison Strip](./benchmark_comparison.png)

## Quantitative Held-Out Accuracy Results

| Region | Model / Pipeline | Disk Size | CPU Time (ms) | Full MAE | Full RMSE | Full PSNR | Full SSIM | Cloud-Only PSNR | Cloud-Only SSIM |
|---|---|---|---:|---:|---:|---:|---:|---:|---:|
| Pune (Trained Region) | Cloudy Input (Baseline) | — | 0.0 | 0.0672 | 0.1712 | 15.33 dB | 0.5974 | 6.39 dB | 0.2334 |
| Pune (Trained Region) | Prithvi-EO Finetuned (224px) | 1012.38 MB | 1142.0 | 0.1010 | 0.1332 | 17.51 dB | 0.3021 | 18.54 dB | 0.1987 |
| Pune (Trained Region) | Raw DualHeadUNet ONNX (384px) | 29.38 MB | 4153.7 | 0.1103 | 0.1403 | 17.06 dB | 0.3348 | 15.55 dB | 0.0232 |
| Pune (Trained Region) | Full AETHER-SAR Pipeline (ONNX + Pyramid + Prior) | 29.38 MB | 4601.0 | 0.0193 | 0.0480 | 26.38 dB | 0.9511 | 19.73 dB | 0.7879 |
| Mumbai (Coastal Urban) | Cloudy Input (Baseline) | — | 0.0 | 0.0641 | 0.1650 | 15.65 dB | 0.6889 | 6.73 dB | 0.2623 |
| Mumbai (Coastal Urban) | Prithvi-EO Finetuned (224px) | 1012.38 MB | 601.1 | 0.1217 | 0.1620 | 15.81 dB | 0.1561 | 16.84 dB | 0.1758 |
| Mumbai (Coastal Urban) | Raw DualHeadUNet ONNX (384px) | 29.38 MB | 3215.8 | 0.1233 | 0.1643 | 15.69 dB | 0.3029 | 15.39 dB | 0.2939 |
| Mumbai (Coastal Urban) | Full AETHER-SAR Pipeline (ONNX + Pyramid + Prior) | 29.38 MB | 3558.6 | 0.0194 | 0.0498 | 26.06 dB | 0.9598 | 19.15 dB | 0.7984 |
| Tokyo (Outside India) | Cloudy Input (Baseline) | — | 0.0 | 0.0807 | 0.2084 | 13.62 dB | 0.6102 | 4.67 dB | 0.1079 |
| Tokyo (Outside India) | Prithvi-EO Finetuned (224px) | 1012.38 MB | 767.7 | 0.1349 | 0.1914 | 14.36 dB | 0.0961 | 15.92 dB | 0.1137 |
| Tokyo (Outside India) | Raw DualHeadUNet ONNX (384px) | 29.38 MB | 4819.4 | 0.1237 | 0.1655 | 15.63 dB | 0.3448 | 15.65 dB | 0.1947 |
| Tokyo (Outside India) | Full AETHER-SAR Pipeline (ONNX + Pyramid + Prior) | 29.38 MB | 5226.7 | 0.0220 | 0.0554 | 25.13 dB | 0.9610 | 18.62 dB | 0.8277 |

## Reproduce Locally

```powershell
d:\~BE_CSE_2026-27_Sem_7\Antriksh-os\aether-sar\backend\.venv\Scripts\python.exe tests/benchmark_models.py
```
