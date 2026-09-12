"""Training script for Dual-Head U-Net on SEN12MS-CR dataset.

Dataset: https://mediatum.ub.tum.de/1554803
Expected directory layout after extraction:
  data/sen12ms-cr/
    train/
      sar/
      cloudy/
      cloud_free/
    val/
      ...
"""

from __future__ import annotations

import argparse
from pathlib import Path

import torch
import torch.nn.functional as F
from torch.utils.data import DataLoader, Dataset
from torchvision.io import read_image
from torchvision.transforms.functional import convert_image_dtype, resize

from app.models.aether_sar_model import AetherSARLoss, DualHeadUNet


class SEN12MSCRDataset(Dataset):
    def __init__(self, root: str, split: str = "train", size: int = 256, max_samples: int = None) -> None:
        self.root = Path(root) / split
        self.size = size
        self.samples = sorted((self.root / "cloud_free").glob("*.tif"))
        if max_samples is not None and max_samples > 0:
            self.samples = self.samples[:max_samples]

    def __len__(self) -> int:
        return len(self.samples)

    def _load_rgb(self, path: Path) -> torch.Tensor:
        from PIL import Image
        import torchvision.transforms.functional as TF
        img_pil = Image.open(str(path)).convert('RGB')
        img = TF.to_tensor(img_pil)
        img = resize(img, [self.size, self.size], antialias=True)
        return img

    def __getitem__(self, idx: int) -> tuple[torch.Tensor, torch.Tensor]:
        name = self.samples[idx].name
        sar = self._load_rgb(self.root / "sar" / name)
        cloudy = self._load_rgb(self.root / "cloudy" / name)
        cloud_free = self._load_rgb(self.root / "cloud_free" / name)
        inputs = torch.cat([sar, cloudy], dim=0)
        return inputs, cloud_free


def train(args: argparse.Namespace) -> None:
    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    print(f"Using device: {device}")
    model = DualHeadUNet(in_channels=6).to(device)
    criterion = AetherSARLoss(uncertainty_weight=args.uncertainty_weight)
    optimizer = torch.optim.AdamW(model.parameters(), lr=args.lr)

    # Checkpoint resume logic
    checkpoint_path = Path(args.output).parent / "checkpoint.pth"
    start_epoch = 0
    if checkpoint_path.exists():
        print(f"Resuming from checkpoint: {checkpoint_path}")
        checkpoint = torch.load(checkpoint_path, map_location=device, weights_only=False)
        model.load_state_dict(checkpoint["model_state_dict"])
        optimizer.load_state_dict(checkpoint["optimizer_state_dict"])
        start_epoch = checkpoint["epoch"] + 1
        print(f"Resumed from epoch {start_epoch}/{args.epochs}")

    train_loader = DataLoader(
        SEN12MSCRDataset(args.data_dir, "train", args.image_size, args.max_samples),
        batch_size=args.batch_size,
        shuffle=True,
        num_workers=args.workers,
        pin_memory=device.type == "cuda",
    )

    print(f"Dataset: {len(train_loader.dataset)} samples, {len(train_loader)} batches per epoch")

    model.train()
    for epoch in range(start_epoch, args.epochs):
        epoch_loss = 0.0
        batch_count = 0
        for inputs, targets in train_loader:
            inputs = inputs.to(device)
            targets = targets.to(device)

            optimizer.zero_grad(set_to_none=True)
            pred_rgb, pred_uncertainty = model(inputs)
            loss, metrics = criterion(pred_rgb, pred_uncertainty, targets)
            loss.backward()
            optimizer.step()
            epoch_loss += metrics["total_loss"]
            batch_count += 1
            if batch_count % 50 == 0:
                print(f"  Epoch {epoch + 1}/{args.epochs} — batch {batch_count}/{len(train_loader)}")

        avg = epoch_loss / max(len(train_loader), 1)
        print(f"Epoch {epoch + 1}/{args.epochs} — loss: {avg:.4f}")

        # Save checkpoint after every epoch
        Path(args.output).parent.mkdir(parents=True, exist_ok=True)
        torch.save({
            "epoch": epoch,
            "model_state_dict": model.state_dict(),
            "optimizer_state_dict": optimizer.state_dict(),
            "loss": avg,
        }, checkpoint_path)
        print(f"  Checkpoint saved! Safe to shut down now.")

    Path(args.output).parent.mkdir(parents=True, exist_ok=True)
    torch.save(model.state_dict(), args.output)
    print(f"Final weights saved to {args.output}")
    # Clean up checkpoint since training is complete
    if checkpoint_path.exists():
        checkpoint_path.unlink()
        print("Checkpoint cleaned up. Training complete!")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Train AETHER-SAR Dual-Head U-Net")
    parser.add_argument("--data-dir", default="./data/sen12ms-cr")
    parser.add_argument("--output", default="./weights/aether_sar.pth")
    parser.add_argument("--epochs", type=int, default=50)
    parser.add_argument("--batch-size", type=int, default=4)
    parser.add_argument("--lr", type=float, default=1e-4)
    parser.add_argument("--image-size", type=int, default=256)
    parser.add_argument("--workers", type=int, default=4)
    parser.add_argument("--max-samples", type=int, default=None, help="Limit dataset size for faster training")
    parser.add_argument("--uncertainty-weight", type=float, default=0.1)
    train(parser.parse_args())
