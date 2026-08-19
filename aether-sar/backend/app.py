from app.main import app
import spaces

@spaces.GPU
def dummy_gpu_fn():
    pass
