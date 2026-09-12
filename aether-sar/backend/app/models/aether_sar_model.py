from __future__ import annotations

import torch
import torch.nn as nn
import torch.nn.functional as F

class DualHeadUNet(nn.Module):
    def __init__(self, in_channels=6, out_channels=3):
        super().__init__()
        self.enc1 = self._conv_block(in_channels, 64)
        self.enc2 = self._conv_block(64, 128)
        self.enc3 = self._conv_block(128, 256)
        
        self.bottleneck = self._conv_block(256, 512)
        
        self.up3 = nn.ConvTranspose2d(512, 256, kernel_size=2, stride=2)
        self.dec3 = self._conv_block(512, 256)
        
        self.up2 = nn.ConvTranspose2d(256, 128, kernel_size=2, stride=2)
        self.dec2 = self._conv_block(256, 128)
        
        self.up1 = nn.ConvTranspose2d(128, 64, kernel_size=2, stride=2)
        self.dec1 = self._conv_block(128, 64)
        
        self.rgb_head = nn.Conv2d(64, out_channels, kernel_size=1)
        self.uncertainty_head = nn.Conv2d(64, out_channels, kernel_size=1)

    def _conv_block(self, in_c, out_c):
        return nn.Sequential(
            nn.Conv2d(in_c, out_c, kernel_size=3, padding=1),
            nn.BatchNorm2d(out_c),
            nn.ReLU(inplace=True),
            nn.Conv2d(out_c, out_c, kernel_size=3, padding=1),
            nn.BatchNorm2d(out_c),
            nn.ReLU(inplace=True)
        )

    def forward(self, x):
        e1 = self.enc1(x)
        e2 = self.enc2(F.max_pool2d(e1, 2))
        e3 = self.enc3(F.max_pool2d(e2, 2))
        
        b = self.bottleneck(F.max_pool2d(e3, 2))
        
        d3 = self.dec3(torch.cat([self.up3(b), e3], dim=1))
        d2 = self.dec2(torch.cat([self.up2(d3), e2], dim=1))
        d1 = self.dec1(torch.cat([self.up1(d2), e1], dim=1))
        
        rgb = torch.sigmoid(self.rgb_head(d1))
        uncertainty = F.softplus(self.uncertainty_head(d1)) + 1e-6
        return rgb, uncertainty


class AetherSARLoss(nn.Module):
    def __init__(self, uncertainty_weight=0.1):
        super().__init__()
        self.uncertainty_weight = uncertainty_weight

    def forward(self, pred_rgb, pred_uncertainty, target_rgb):
        l1_loss = torch.abs(pred_rgb - target_rgb)
        attenuated_loss = torch.mean(torch.exp(-pred_uncertainty) * l1_loss + self.uncertainty_weight * pred_uncertainty)
        mse_loss = F.mse_loss(pred_rgb, target_rgb)
        
        return attenuated_loss + mse_loss, {
            "attenuated": attenuated_loss.item(),
            "mse": mse_loss.item(),
            "total_loss": (attenuated_loss + mse_loss).item()
        }


def create_model(weights_path: str | None = None, device: str = "cpu") -> DualHeadUNet:
    model = DualHeadUNet(in_channels=6)
    if weights_path:
        try:
            state = torch.load(weights_path, map_location=device, weights_only=True)
            model.load_state_dict(state)
        except FileNotFoundError:
            pass
    model.to(device)
    model.eval()
    return model
