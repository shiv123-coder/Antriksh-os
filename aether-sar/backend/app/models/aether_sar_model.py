"""
Dual-Head U-Net for AETHER-SAR cloud removal with epistemic uncertainty.

Input: 6 channels (3 SAR + 3 cloudy RGB)
Outputs:
  - cloud_free_rgb: 3-channel reconstructed image
  - uncertainty_heatmap: 1-channel epistemic uncertainty map
"""

from __future__ import annotations

import torch
import torch.nn as nn
import torch.nn.functional as F


class DoubleConv(nn.Module):
    def __init__(self, in_channels: int, out_channels: int) -> None:
        super().__init__()
        self.block = nn.Sequential(
            nn.Conv2d(in_channels, out_channels, kernel_size=3, padding=1, bias=False),
            nn.BatchNorm2d(out_channels),
            nn.ReLU(inplace=True),
            nn.Conv2d(out_channels, out_channels, kernel_size=3, padding=1, bias=False),
            nn.BatchNorm2d(out_channels),
            nn.ReLU(inplace=True),
        )

    def forward(self, x: torch.Tensor) -> torch.Tensor:
        return self.block(x)


class DownBlock(nn.Module):
    def __init__(self, in_channels: int, out_channels: int) -> None:
        super().__init__()
        self.conv = DoubleConv(in_channels, out_channels)
        self.pool = nn.MaxPool2d(2)

    def forward(self, x: torch.Tensor) -> tuple[torch.Tensor, torch.Tensor]:
        skip = self.conv(x)
        return self.pool(skip), skip


class UpBlock(nn.Module):
    def __init__(self, in_channels: int, out_channels: int) -> None:
        super().__init__()
        self.up = nn.ConvTranspose2d(in_channels, in_channels // 2, kernel_size=2, stride=2)
        self.conv = DoubleConv(in_channels, out_channels)

    def forward(self, x: torch.Tensor, skip: torch.Tensor) -> torch.Tensor:
        x = self.up(x)
        if x.shape[-2:] != skip.shape[-2:]:
            x = F.interpolate(x, size=skip.shape[-2:], mode="bilinear", align_corners=False)
        x = torch.cat([skip, x], dim=1)
        return self.conv(x)


class DualHeadUNet(nn.Module):
    """
    U-Net backbone with dual output heads for reconstruction and uncertainty.
    """

    def __init__(self, in_channels: int = 6, base_features: int = 64) -> None:
        super().__init__()
        f = base_features

        self.inc = DoubleConv(in_channels, f)
        self.down1 = DownBlock(f, f * 2)
        self.down2 = DownBlock(f * 2, f * 4)
        self.down3 = DownBlock(f * 4, f * 8)
        self.down4 = DownBlock(f * 8, f * 16)

        self.bottleneck = DoubleConv(f * 16, f * 32)

        self.up1 = UpBlock(f * 32, f * 16)
        self.up2 = UpBlock(f * 16, f * 8)
        self.up3 = UpBlock(f * 8, f * 4)
        self.up4 = UpBlock(f * 4, f * 2)

        self.decoder_final = DoubleConv(f * 2, f)

        self.reconstruction_head = nn.Sequential(
            nn.Conv2d(f, f // 2, kernel_size=3, padding=1),
            nn.ReLU(inplace=True),
            nn.Conv2d(f // 2, 3, kernel_size=1),
            nn.Sigmoid(),
        )

        self.uncertainty_head = nn.Sequential(
            nn.Conv2d(f, f // 2, kernel_size=3, padding=1),
            nn.ReLU(inplace=True),
            nn.Conv2d(f // 2, 1, kernel_size=1),
            nn.Softplus(),
        )

    def forward(
        self, x: torch.Tensor
    ) -> tuple[torch.Tensor, torch.Tensor]:
        x0 = self.inc(x)
        x1, s1 = self.down1(x0)
        x2, s2 = self.down2(x1)
        x3, s3 = self.down3(x2)
        x4, s4 = self.down4(x3)

        x5 = self.bottleneck(x4)
        x = self.up1(x5, s4)
        x = self.up2(x, s3)
        x = self.up3(x, s2)
        x = self.up4(x, s1)
        features = self.decoder_final(x)

        cloud_free_rgb = self.reconstruction_head(features)
        uncertainty_heatmap = self.uncertainty_head(features)
        return cloud_free_rgb, uncertainty_heatmap


class AetherSARLoss(nn.Module):
    """Combined MSE reconstruction loss and Gaussian NLL uncertainty loss."""

    def __init__(self, uncertainty_weight: float = 0.1) -> None:
        super().__init__()
        self.uncertainty_weight = uncertainty_weight

    def forward(
        self,
        pred_rgb: torch.Tensor,
        pred_uncertainty: torch.Tensor,
        target_rgb: torch.Tensor,
    ) -> tuple[torch.Tensor, dict[str, float]]:
        recon_loss = F.mse_loss(pred_rgb, target_rgb)

        variance = pred_uncertainty.clamp(min=1e-6)
        gnll = 0.5 * (torch.log(variance) + (target_rgb - pred_rgb).pow(2).mean(dim=1, keepdim=True) / variance)
        uncertainty_loss = gnll.mean()

        total = recon_loss + self.uncertainty_weight * uncertainty_loss
        return total, {
            "reconstruction_loss": recon_loss.item(),
            "uncertainty_loss": uncertainty_loss.item(),
            "total_loss": total.item(),
        }


def create_model(weights_path: str | None = None, device: str = "cpu") -> DualHeadUNet:
    model = DualHeadUNet(in_channels=6, base_features=64)
    if weights_path:
        try:
            state = torch.load(weights_path, map_location=device, weights_only=True)
            model.load_state_dict(state)
        except FileNotFoundError:
            pass
    model.to(device)
    model.eval()
    return model
