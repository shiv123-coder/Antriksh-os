# ANTARIKSH-OS Module 4: GEO-GRAPH (Topological Routing)

## Overview
GEO-GRAPH is the fourth core module of the **ANTARIKSH-OS AI-Powered Real-Time Decision System**.
It solves the "spectral blindness" problem in urban satellite imagery by using a two-part pipeline to guarantee safe evacuation routes during natural disasters (e.g. floods).

1. **Vertical A (Computer Vision)**: A context-aware Deep Learning model (U-Net/SegFormer) trained to "see through" occlusions like tree canopies, building shadows, and clouds to extract continuous road networks.
2. **Vertical B (Graph Theory)**: Mathematical graph-healing logic to close topological gaps, followed by centrality analysis and simulated stress-tests of the road network to compute safe evacuation routes via Dijkstra / A*.

## Architecture
```
[Satellite Imagery] -> (Data Pipeline) -> [Occlusion-Augmented Tiles]
                                                  |
                                                  v
                                      [U-Net / D-LinkNet Model]
                                                  |
                                                  v
                                           [Binary Mask]
                                                  |
                                                  v
                          (Skeletonize & Graph-Heal / Persistent Homology)
                                                  |
                                                  v
                                         [Connected Graph]
                                                  |
                                                  v
                          (Betweenness Centrality & Evacuation Routing)
                                                  |
                                                  v
                                   [Web Command Console Dashboard]
```

## Setup & Configuration
GEO-GRAPH uses a `.env` configuration file to handle all hyperparameters, AOI (Area of Interest) coordinates, and API endpoints dynamically.

1. Install dependencies:
   ```bash
   pip install -r requirements.txt
   ```
2. Copy the environment template and adjust if necessary:
   ```bash
   cp .env.example .env
   ```

## Execution
For full execution details on training, graph healing, and dashboard deployment, see `docs/DASHBOARD_GUIDE.md`.
