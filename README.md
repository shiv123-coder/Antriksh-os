# ANTARIKSH-OS

An AI-powered, real-time enterprise geospatial intelligence platform designed for disaster management, topological routing, and space telemetry.

## System Pipeline Integration

The true power of ANTARIKSH-OS lies in its interconnected modules. For example, during severe weather events (like monsoons or cyclones), standard optical satellites are blinded by clouds, making road extraction impossible. 
**ANTARIKSH-OS solves this by running AETHER-SAR to strip away the clouds using SAR radar, and then passes the perfect cloud-free image to GEO-GRAPH to compute highly accurate, real-time evacuation routes.**

## Core Modules

| Module | Description |
|--------|-------------|
| [**1. AETHER-SAR**](./aether-sar/) | Radar-guided optical cloud removal system using ZeroGPU and epistemic uncertainty heatmaps. Provides the foundational clear imagery required by downstream modules. |
| [**2. GEO-GRAPH**](./geo-graph/) | Topological routing and network resilience engine. Extracts road graphs from Aether-SAR's cloud-free imagery and computes safe evacuation routes (Dijkstra/A*) during active disasters (e.g., floods, bridge collapses). |
| [**3. WEB COMMAND CONSOLE**](./frontend/) | The central Next.js glassmorphic dashboard that unifies all AI modules into a single, high-performance web interface. |

### Running the System Locally

To launch the entire platform, start the three separate microservices:

1. **Aether-SAR Backend:** `cd aether-sar/backend && python local_api.py` (Port 8000)
2. **Geo-Graph Backend:** `cd geo-graph && python api.py` (Port 8001)
3. **Web Command Console:** `cd frontend && npm run dev` (Port 3000)

Open `http://localhost:3000` to access the main hub.
