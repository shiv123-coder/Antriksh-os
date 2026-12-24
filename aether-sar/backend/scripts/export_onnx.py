import inspect
from pathlib import Path

import torch
from app.models.aether_sar_model import DualHeadUNet


def export_model():
    print("Loading PyTorch model...")
    model = DualHeadUNet(in_channels=6)
    weights_path = Path("weights/aether_sar.pth")
    if not weights_path.exists():
        print(f"Error: {weights_path} not found!")
        return

    checkpoint = torch.load(weights_path, map_location="cpu", weights_only=False)
    if isinstance(checkpoint, dict) and "model_state_dict" in checkpoint:
        model.load_state_dict(checkpoint["model_state_dict"])
    elif isinstance(checkpoint, dict) and "model_state" in checkpoint:
        model.load_state_dict(checkpoint["model_state"])
    else:
        model.load_state_dict(checkpoint)
    model.eval()

    # Dummy input with spatial dynamic axes so inference scales up to 512x512
    dummy_input = torch.randn(1, 6, 256, 256)
    onnx_path = weights_path.with_suffix(".onnx")
    print(f"Exporting to {onnx_path}...")

    export_kwargs = {
        "export_params": True,
        "opset_version": 14,
        "do_constant_folding": True,
        "input_names": ["input"],
        "output_names": ["rgb", "uncertainty"],
        "dynamic_axes": {
            "input": {0: "batch_size", 2: "height", 3: "width"},
            "rgb": {0: "batch_size", 2: "height", 3: "width"},
            "uncertainty": {0: "batch_size", 2: "height", 3: "width"},
        },
    }
    sig = inspect.signature(torch.onnx.export)
    if "dynamo" in sig.parameters:
        export_kwargs["dynamo"] = False

    torch.onnx.export(model, dummy_input, onnx_path, **export_kwargs)
    print(f"ONNX export complete: {onnx_path} ({onnx_path.stat().st_size / (1024 * 1024):.2f} MB)")


if __name__ == "__main__":
    export_model()
