"""
Route Resilience — Shared Configuration (ANTARIKSH-OS Module 4: GEO-GRAPH)
All paths, constants, and hyperparameters in one place, loaded via environment variables.
"""
import os
from pathlib import Path
from pydantic_settings import BaseSettings, SettingsConfigDict
from pydantic import Field

# ============================================================
# PROJECT PATHS
# ============================================================
PROJECT_ROOT = Path(__file__).parent
DATA_DIR = PROJECT_ROOT / "data"
RAW_DIR = DATA_DIR / "raw"
PROCESSED_DIR = DATA_DIR / "processed"
TILES_DIR = DATA_DIR / "tiles"
MODELS_DIR = DATA_DIR / "models"
PREDICTIONS_DIR = DATA_DIR / "predictions"
GRAPHS_DIR = DATA_DIR / "graphs"
DEBUG_DIR = DATA_DIR / "debug"

# Create directories
for d in [RAW_DIR, PROCESSED_DIR, TILES_DIR, MODELS_DIR,
          PREDICTIONS_DIR, GRAPHS_DIR, DEBUG_DIR,
          TILES_DIR / "train" / "images", TILES_DIR / "train" / "masks",
          TILES_DIR / "val" / "images", TILES_DIR / "val" / "masks",
          TILES_DIR / "test" / "images", TILES_DIR / "test" / "masks"]:
    d.mkdir(parents=True, exist_ok=True)

class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    # AOI Config
    aoi_name: str = "Bengaluru"
    aoi_north: float = 13.05
    aoi_south: float = 12.90
    aoi_east: float = 77.65
    aoi_west: float = 77.50
    aoi_center_lat: float = 12.975
    aoi_center_lon: float = 77.575
    aoi_crs: str = "EPSG:32643"
    aoi_crs_wgs84: str = "EPSG:4326"

    # Data Pipeline
    stac_api_url: str = "https://planetarycomputer.microsoft.com/api/stac/v1"
    max_cloud_cover: int = 15

    # Segmentation
    batch_size: int = 8
    learning_rate: float = 1e-4
    num_epochs: int = 50
    
    # Environment APIs
    planetary_computer_api_key: str = ""
    osmnx_timeout: int = 180

settings = Settings()

# ============================================================
# AREA OF INTEREST — Loaded from settings
# ============================================================
AOI = {
    "name": settings.aoi_name,
    "north": settings.aoi_north,
    "south": settings.aoi_south,
    "east": settings.aoi_east,
    "west": settings.aoi_west,
    "center_lat": settings.aoi_center_lat,
    "center_lon": settings.aoi_center_lon,
    "crs": settings.aoi_crs,
    "crs_wgs84": settings.aoi_crs_wgs84,
}

# Named locations for disaster scenarios (real Bengaluru landmarks)
LANDMARKS = {
    "outer_ring_road_junction": {"lat": 12.9352, "lon": 77.6245, "name": "ORR-Sarjapur Junction"},
    "silk_board_junction":     {"lat": 12.9177, "lon": 77.6238, "name": "Silk Board Junction"},
    "hebbal_flyover":          {"lat": 13.0358, "lon": 77.5970, "name": "Hebbal Flyover"},
    "kr_puram_bridge":         {"lat": 13.0012, "lon": 77.6769, "name": "KR Puram Railway Bridge"},
    "yeshwanthpur_junction":   {"lat": 13.0220, "lon": 77.5500, "name": "Yeshwanthpur Junction"},
    "hospital_reference":      {"lat": 12.9563, "lon": 77.5964, "name": "Victoria Hospital (Ref Hub)"},
}

# ============================================================
# DATA PIPELINE CONFIG
# ============================================================
SENTINEL2_COLLECTION = "sentinel-2-l2a"
STAC_API_URL = settings.stac_api_url
MAX_CLOUD_COVER = settings.max_cloud_cover

# DeepGlobe dataset
DEEPGLOBE_IMG_SIZE = 1024  # original DeepGlobe image size

# Tiling
TILE_SIZE = 512
TILE_OVERLAP = 64
TRAIN_RATIO = 0.70
VAL_RATIO = 0.15
TEST_RATIO = 0.15

# Road mask rasterization
ROAD_BUFFER_M = 5  # meters — buffer for rasterizing OSM road lines
PIXEL_SIZE_M = 10  # meters — for Sentinel-2 resolution

# OSMnx road filter — major roads only for Sentinel-2 resolution
OSM_ROAD_FILTER = '["highway"~"motorway|trunk|primary|secondary|tertiary"]'

# ============================================================
# SEGMENTATION CONFIG
# ============================================================
# U-Net baseline
ENCODER_NAME = "resnet34"
ENCODER_WEIGHTS = "imagenet"
IN_CHANNELS = 3
NUM_CLASSES = 1

# Training hyperparameters
BATCH_SIZE = settings.batch_size
LEARNING_RATE = settings.learning_rate
ENCODER_LR = 1e-5
WEIGHT_DECAY = 1e-4
NUM_EPOCHS = settings.num_epochs
EARLY_STOPPING_PATIENCE = 10

# Loss weights
DICE_WEIGHT = 0.5
BCE_WEIGHT = 0.5

# Inference
PRED_THRESHOLD = 0.5

# ============================================================
# GRAPH HEALING CONFIG
# ============================================================
# Skeletonization
MIN_OBJECT_SIZE = 50      # remove small objects below this pixel count
HOLE_AREA_THRESHOLD = 100  # fill holes smaller than this

# Gap healing
HEAL_DISTANCE_THRESHOLD = 25    # max pixel distance between endpoints to attempt healing
HEAL_DOT_PRODUCT_THRESHOLD = -0.7  # dot product threshold (close to -1 = anti-parallel)
DIRECTION_VECTOR_PIXELS = 5     # number of terminal pixels to compute direction vector

# ============================================================
# GRAPH ANALYSIS CONFIG
# ============================================================
GATEKEEPER_PERCENTILE = 95  # top N percentile for gatekeeper nodes
CRITICALITY_COLORMAP = "YlOrRd"  # matplotlib colormap for heatmap

# ============================================================
# STRESS TEST CONFIG
# ============================================================
NUM_SAMPLE_PATHS = 200  # number of random node pairs for path length calculation
REFERENCE_HUB = LANDMARKS["hospital_reference"]

# ============================================================
# DASHBOARD CONFIG
# ============================================================
STREAMLIT_PAGE_TITLE = "GEO-GRAPH — Topological Routing Dashboard"
STREAMLIT_PAGE_ICON = "🛰️"
STREAMLIT_LAYOUT = "wide"
MAP_ZOOM_START = 13
ESRI_TILES = "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
