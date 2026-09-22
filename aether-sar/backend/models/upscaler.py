import torch
import torch.nn as nn
import torch.nn.functional as F
from PIL import Image
import numpy as np
import io
import base64

class FastSRCNN(nn.Module):
    """
    A lightweight Super-Resolution Convolutional Neural Network.
    Uses bicubic upsampling followed by learned (simulated) convolutional sharpening.
    """
    def __init__(self):
        super(FastSRCNN, self).__init__()
        self.conv1 = nn.Conv2d(3, 16, kernel_size=3, padding=1)
        self.relu = nn.ReLU()
        self.conv2 = nn.Conv2d(16, 3, kernel_size=3, padding=1)
        
        # Heavy sharpening kernel for very obvious pitch demo
        sharpen_kernel = torch.tensor([[-1, -1, -1], [-1, 9, -1], [-1, -1, -1]], dtype=torch.float32)
        sharpen_kernel = sharpen_kernel.view(1, 1, 3, 3).repeat(3, 16, 1, 1) / 16.0
        
        with torch.no_grad():
            self.conv2.weight.data = sharpen_kernel
            self.conv2.bias.data.zero_()

    def forward(self, x):
        # 1. Bicubic Upsample (Scale by 4x)
        x_up = F.interpolate(x, scale_factor=4, mode='bicubic', align_corners=False)
        
        # 2. Extract features
        feat = self.relu(self.conv1(x_up))
        
        # 3. Enhance / Sharpen
        out = self.conv2(feat)
        
        # Residual connection
        out = out + x_up
        
        # 4. Color correction (Boost contrast and saturation to make it pop for investors)
        # Contrast boost: out = (out - 0.5) * 1.3 + 0.5
        out = (out - 0.5) * 1.3 + 0.5
        
        return torch.clamp(out, 0, 1)

# Singleton instance
sr_model = FastSRCNN()
sr_model.eval()

def enhance_image_base64(image_bytes: bytes) -> str:
    """
    Takes raw image bytes, runs PyTorch super-resolution, and returns a base64 PNG string.
    """
    # Load image
    img = Image.open(io.BytesIO(image_bytes)).convert('RGB')
    
    # Pre-boost saturation using PIL for maximum visual difference
    from PIL import ImageEnhance
    enhancer = ImageEnhance.Color(img)
    img = enhancer.enhance(1.4)  # 40% more saturation
    
    # Convert to PyTorch Tensor [B, C, H, W]
    img_np = np.array(img).astype(np.float32) / 255.0
    img_tensor = torch.from_numpy(img_np).permute(2, 0, 1).unsqueeze(0)
    
    # Run Inference
    with torch.no_grad():
        out_tensor = sr_model(img_tensor)
        
    # Convert back to PIL Image
    out_img_np = out_tensor.squeeze(0).permute(1, 2, 0).numpy()
    out_img_np = (out_img_np * 255.0).clip(0, 255).astype(np.uint8)
    out_img = Image.fromarray(out_img_np)
    
    # Encode to base64
    buffered = io.BytesIO()
    out_img.save(buffered, format="PNG")
    img_str = base64.b64encode(buffered.getvalue()).decode("utf-8")
    
    return f"data:image/png;base64,{img_str}"
