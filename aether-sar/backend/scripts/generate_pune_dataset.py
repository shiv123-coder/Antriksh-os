import os
import requests
from pathlib import Path
from io import BytesIO
from PIL import Image
import ee
import concurrent.futures

def init_gee():
    # Go up one directory to find gee-service-account.json
    cred_path = Path(__file__).resolve().parent.parent / 'gee-service-account.json'
    if cred_path.exists():
        print(f"Authenticating GEE using {cred_path}")
        ee.Initialize(ee.ServiceAccountCredentials('', key_file=str(cred_path)))
    else:
        print("No gee-service-account.json found. Trying default authentication...")
        ee.Initialize()

def generate_pune_dataset():
    init_gee()
    
    # Pune Center Coordinates
    lon, lat = 73.8567, 18.5204
    pune_point = ee.Geometry.Point([lon, lat])
    pune_region = pune_point.buffer(50000) # 50km radius around Pune
    
    num_samples = 7000
    patch_size = 256
    
    # Create the folder structure exactly as train.py expects
    base_dir = Path(__file__).resolve().parent.parent / 'data' / 'sen12ms-cr' / 'train'
    (base_dir / 'sar').mkdir(parents=True, exist_ok=True)
    (base_dir / 'cloudy').mkdir(parents=True, exist_ok=True)
    (base_dir / 'cloud_free').mkdir(parents=True, exist_ok=True)
    
    print(f"Generating {num_samples} patches around Pune...")
    print(f"Output directory: {base_dir}")
    
    # Generate random points within the 50km Pune region (GEE limits to 5000 per request, so we chunk it)
    points = []
    for _ in range(num_samples // 1000):
        points.extend(ee.FeatureCollection.randomPoints(pune_region, 1000).getInfo()['features'])
    if num_samples % 1000 != 0:
        points.extend(ee.FeatureCollection.randomPoints(pune_region, num_samples % 1000).getInfo()['features'])
    
    successful_patches = 0
    
    def process_patch(args):
        i, feature = args
        
        sar_path = base_dir / 'sar' / f'pune_{i:03d}.tif'
        cloudy_path = base_dir / 'cloudy' / f'pune_{i:03d}.tif'
        clear_path = base_dir / 'cloud_free' / f'pune_{i:03d}.tif'
        
        if sar_path.exists() and cloudy_path.exists() and clear_path.exists():
            return 1
            
        coords = feature['geometry']['coordinates']
        pt = ee.Geometry.Point(coords)
        region = pt.buffer(2000).bounds() # ~4x4km physical patch size
        
        try:
            # 1. Cloudy Optical (Monsoon 2023)
            s2_cloudy = ee.ImageCollection('COPERNICUS/S2_SR_HARMONIZED') \
                .filterBounds(pt).filterDate('2023-07-01', '2023-09-30') \
                .filter(ee.Filter.gt('CLOUDY_PIXEL_PERCENTAGE', 60)) \
                .select(['B4', 'B3', 'B2']).first()
                
            # 2. Clear Optical (Dry season 2023)
            s2_clear = ee.ImageCollection('COPERNICUS/S2_SR_HARMONIZED') \
                .filterBounds(pt).filterDate('2023-01-01', '2023-05-31') \
                .filter(ee.Filter.lt('CLOUDY_PIXEL_PERCENTAGE', 5)) \
                .select(['B4', 'B3', 'B2']).first()
                
            # 3. SAR (Matching the cloudy optical date)
            s1 = ee.ImageCollection('COPERNICUS/S1_GRD') \
                .filterBounds(pt).filterDate('2023-07-01', '2023-09-30') \
                .filter(ee.Filter.listContains('transmitterReceiverPolarisation', 'VV')) \
                .select(['VV', 'VH']).first()
            
            # Request Image URLs from GEE
            url_cloudy = s2_cloudy.visualize(min=0, max=3000).getThumbURL({'dimensions': patch_size, 'region': region, 'format': 'png'})
            url_clear = s2_clear.visualize(min=0, max=3000).getThumbURL({'dimensions': patch_size, 'region': region, 'format': 'png'})
            url_sar = s1.visualize(min=-25, max=0).getThumbURL({'dimensions': patch_size, 'region': region, 'format': 'png'})
            
            # Download and save as .tif for compatibility with train.py
            def save_tif(url, path):
                res = requests.get(url)
                res.raise_for_status()
                img = Image.open(BytesIO(res.content)).convert('RGB')
                img.save(path, format='TIFF')
            
            save_tif(url_sar, sar_path)
            save_tif(url_cloudy, cloudy_path)
            save_tif(url_clear, clear_path)
            
            print(f"[{i+1}/{num_samples}] Saved patch pune_{i:03d}.tif")
            return 1
        except Exception as e:
            print(f"[{i+1}/{num_samples}] Skipped due to missing data at coordinate: {e}")
            return 0

    with concurrent.futures.ThreadPoolExecutor(max_workers=10) as executor:
        results = list(executor.map(process_patch, enumerate(points)))
        
    successful_patches = sum(results)

    print(f"\nDataset generation complete! Successfully generated {successful_patches} patches.")
    print("You can now run `python train.py` to train the model on this Pune dataset.")

if __name__ == '__main__':
    generate_pune_dataset()
