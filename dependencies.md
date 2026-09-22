# ANTARIKSH-OS Dependency Guide

This document contains all the commands used to install the dependencies across the different microservices of the Antriksh-OS project. Use this reference when setting up the project on a new machine or writing your startup documentation.

## 1. Aether-SAR Backend (Python)
This is the PyTorch and FastAPI backend for the cloud-removal AI and Earth Engine data retrieval.

```bash
cd aether-sar/backend
pip install -r requirements.txt
```
**Key Dependencies Installed:**
- `torch`, `torchvision`: The core deep learning engine for the NASA Prithvi model.
- `fastapi`, `uvicorn`: The high-performance web server framework.
- `earthengine-api`: Connects to Google Earth Engine to pull live Sentinel-1, Sentinel-2, and NASA SRTM Elevation data.
- `einops`: Required tensor manipulation library for the Vision Transformer architecture.

## 2. Frontend Web Console (Next.js/React)
This is the main web dashboard where users interact with the system.

```bash
cd frontend
npm install
```
*Note: If you are adding the 3D Terrain features specifically, we used the following command to add the WebGL graphics engine:*
```bash
npm install three @react-three/fiber @react-three/drei @types/three
```
**Key Dependencies Installed:**
- `next`, `react`: The core web framework.
- `leaflet`, `react-leaflet`: Powers the interactive 2D map interface.
- `three`, `@react-three/fiber`: Powers the high-performance 3D Terrain Viewer.
- `framer-motion`: Handles the smooth UI animations and layout transitions.
- `lucide-react`: Provides the sleek dashboard icons.

## 3. Geo-Graph & Spectra-Flow Backends (Python)
These handle the topological routing and agricultural hyperspectral analysis.

```bash
cd geo-graph
pip install -r requirements.txt

cd ../spectra-flow
pip install -r requirements.txt
```
**Key Dependencies Installed:**
- `firebase-admin`: Allows the backend to push real-time notifications to the frontend UI via Firestore.
