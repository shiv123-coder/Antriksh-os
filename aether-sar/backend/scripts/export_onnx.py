import torch
from pathlib import Path
from app.models.aether_sar_model import DualHeadUNet

def export_model():
    print("Loading PyTorch model...")
    model = DualHeadUNet(in_channels=6)
    weights_path = Path("weights/aether_sar.pth")
    if not weights_path.exists():
        print(f"Error: {weights_path} not found!")
        return

    model.load_state_dict(torch.load(weights_path, map_location="cpu"))
    model.eval()

    # Dummy input (batch_size=1, channels=6, H=256, W=256)
    dummy_input = torch.randn(1, 6, 256, 256)
    
    onnx_path = weights_path.with_suffix('.onnx')
    print(f"Exporting to {onnx_path}...")
    
    torch.onnx.export(
        model, 
        dummy_input, 
        onnx_path,
        export_params=True,
        opset_version=14,
        do_constant_folding=True,
        input_names=['input'],
        output_names=['rgb', 'uncertainty'],
        dynamic_axes={
            'input': {0: 'batch_size'},
            'rgb': {0: 'batch_size'},
            'uncertainty': {0: 'batch_size'}
        }
    )
    print("ONNX export complete! The model is ready for real-time inference.")

if __name__ == "__main__":
    export_model()
