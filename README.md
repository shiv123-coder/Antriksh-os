# ANTARIKSH-OS

ANTARIKSH-OS (AETHER-SAR Module): An AI-driven, multi-sensor earth observation platform performing real-time radar-guided optical cloud removal with epistemic uncertainty mapping. Built entirely as an **Edge AI architecture**, it executes heavy Deep Learning models directly on local hardware without cloud dependencies, guaranteeing survival during total internet blackouts.

## System Pipeline Integration

The true power of ANTARIKSH-OS lies in its interconnected modules executing seamlessly on the Edge. 
For example, during severe weather events (like monsoons or cyclones), standard optical satellites are blinded by clouds, making road extraction and crop stress analysis impossible. 
**ANTARIKSH-OS solves this by running AETHER-SAR to mathematically strip away the clouds using SAR radar via FFT fusion. It then simultaneously passes the perfect cloud-free image to SPECTRA-FLOW for hyperspectral crop stress analysis and to GEO-GRAPH to compute highly accurate, real-time evacuation routes avoiding the flooded zones.**

## Core Modules

| Module | Description | Port |
|--------|-------------|------|
| [**1. SPECTRA-FLOW (Agriculture)**](./spectra-flow/) | Uses a 1D Pointwise CNN to expand RGB pixels into 64 Hyperspectral bands. Calculates NDWI to detect microscopic vegetation moisture loss, triggering 7-Day Crop Stress Alerts and extracting Flood Masks. | `8002` |
| [**2. AETHER-SAR (Cloud Removal)**](./aether-sar/) | Radar-guided optical cloud removal system using FFT Cross-Attention. Removes monsoon clouds and provides the foundational clear imagery required by downstream modules, along with epistemic uncertainty heatmaps. | `8000` |
| [**3. GEO-GRAPH (Disaster Routing)**](./geo-graph/) | Topological routing and network resilience engine. Extracts road graphs and uses Betti Loss mathematics (Persistent Homology) to guarantee unbreakable routes. Computes safe evacuation routes (A*) avoiding flooded zones provided by Spectra-Flow. | `8001` |
| **4. SURYA-SHIELD (Space Defense)** | Tracks Aditya-L1 Solar X-ray data. Calculates the micro-slope to provide a 2-hour advance warning of dangerous solar flares, allowing ISRO to put satellites in Safe-Mode. | `TBD` |
| [**WEB COMMAND CONSOLE**](./frontend/) | The central Next.js dashboard that unifies all AI modules into a single, high-performance web interface. | `3000` |

### Technology Stack
- **AI / Deep Learning**: PyTorch + ONNX Runtime (Int8 Quantization for <15ms execution)
- **Topological Data Analysis**: Gudhi (Betti Loss)
- **Signal Processing**: SciPy FFT
- **Backend APIs**: Python FastAPI
- **Frontend Dashboard**: Next.js 15, React, Tailwind CSS
- **Persistent Storage**: Cloudinary CDN (Optional extension for historical saving)

### Running the System Locally

To launch the entire platform, start the separate microservices:

1. **Aether-SAR Backend (Module 2):** `cd aether-sar/backend && python local_api.py` (Port 8000)
2. **Geo-Graph Backend (Module 3):** `cd geo-graph && python api.py` (Port 8001)
3. **Spectra-Flow Backend (Module 1):** `cd spectra-flow && python api.py` (Port 8002)
4. **Web Command Console:** `cd frontend && npm run dev` (Port 3000)

Open `http://localhost:3000` to access the main hub.
