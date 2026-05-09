"""
model.py
--------
Deepfake classifier with:
- Pretrained backbone (EfficientNet-B0 or ResNet-50)
- Spatial + frequency-domain fusion
- Transfer learning helpers (freeze early, fine-tune deeper layers)
"""

from __future__ import annotations

from dataclasses import dataclass

import torch
import torch.nn as nn
import torchvision.models as tv_models


@dataclass
class ModelConfig:
    backbone: str = "efficientnet_b0"  # or "resnet50"
    dropout: float = 0.35
    freq_feature_dim: int = 128
    num_classes: int = 2


class FrequencyBranch(nn.Module):
    """Small CNN branch over log-magnitude FFT maps."""

    def __init__(self, out_dim: int = 128) -> None:
        super().__init__()
        self.net = nn.Sequential(
            nn.Conv2d(1, 16, kernel_size=3, stride=2, padding=1),
            nn.BatchNorm2d(16),
            nn.ReLU(inplace=True),
            nn.Conv2d(16, 32, kernel_size=3, stride=2, padding=1),
            nn.BatchNorm2d(32),
            nn.ReLU(inplace=True),
            nn.Conv2d(32, 64, kernel_size=3, stride=2, padding=1),
            nn.BatchNorm2d(64),
            nn.ReLU(inplace=True),
            nn.AdaptiveAvgPool2d((1, 1)),
        )
        self.proj = nn.Linear(64, out_dim)

    def forward(self, x: torch.Tensor) -> torch.Tensor:
        x = self.net(x).flatten(1)
        return self.proj(x)


class DeepfakeNet(nn.Module):
    """
    Spatial-frequency fusion model for binary Real/Fake classification.

    Output logits shape: [B, 2]
    Class convention: 0=Real, 1=Fake
    """

    def __init__(self, cfg: ModelConfig) -> None:
        super().__init__()
        self.cfg = cfg
        self.backbone, spatial_dim = self._build_backbone(cfg.backbone)
        self.freq_branch = FrequencyBranch(out_dim=cfg.freq_feature_dim)

        fusion_dim = spatial_dim + cfg.freq_feature_dim
        self.classifier = nn.Sequential(
            nn.Dropout(cfg.dropout),
            nn.Linear(fusion_dim, 256),
            nn.ReLU(inplace=True),
            nn.Dropout(cfg.dropout),
            nn.Linear(256, cfg.num_classes),
        )

    @staticmethod
    def _build_backbone(name: str) -> tuple[nn.Module, int]:
        name = name.lower().strip()

        if name == "efficientnet_b0":
            model = tv_models.efficientnet_b0(weights=tv_models.EfficientNet_B0_Weights.IMAGENET1K_V1)
            in_dim = model.classifier[1].in_features
            model.classifier = nn.Identity()
            return model, in_dim

        if name == "resnet50":
            model = tv_models.resnet50(weights=tv_models.ResNet50_Weights.IMAGENET1K_V2)
            in_dim = model.fc.in_features
            model.fc = nn.Identity()
            return model, in_dim

        raise ValueError(f"Unsupported backbone: {name}. Use 'efficientnet_b0' or 'resnet50'.")

    def freeze_backbone(self) -> None:
        """Freeze all backbone params (initial transfer-learning phase)."""
        for p in self.backbone.parameters():
            p.requires_grad = False

    def unfreeze_backbone_fraction(self, trainable_fraction: float = 0.35) -> None:
        """
        Fine-tune only deeper part of backbone.
        Keeps early layers frozen and unfreezes last N% params.
        """
        params = list(self.backbone.parameters())
        if not params:
            return

        for p in params:
            p.requires_grad = False

        cutoff = int(len(params) * (1.0 - trainable_fraction))
        for p in params[cutoff:]:
            p.requires_grad = True

    @staticmethod
    def _fft_magnitude(x: torch.Tensor) -> torch.Tensor:
        """
        Build normalized log-magnitude FFT map from RGB tensor.
        Input x shape [B, 3, H, W], output [B, 1, H, W]
        """
        gray = x.mean(dim=1, keepdim=True)
        fft = torch.fft.fft2(gray)
        fft_shift = torch.fft.fftshift(fft)
        mag = torch.log1p(torch.abs(fft_shift))

        # Per-image normalization for stable branch behavior
        b = mag.shape[0]
        mag_flat = mag.view(b, -1)
        min_v = mag_flat.min(dim=1).values.view(b, 1, 1, 1)
        max_v = mag_flat.max(dim=1).values.view(b, 1, 1, 1)
        mag = (mag - min_v) / (max_v - min_v + 1e-6)
        return mag

    def forward(self, x: torch.Tensor) -> torch.Tensor:
        spatial = self.backbone(x)
        freq_map = self._fft_magnitude(x)
        freq = self.freq_branch(freq_map)
        fused = torch.cat([spatial, freq], dim=1)
        return self.classifier(fused)


def build_model(backbone: str = "efficientnet_b0", dropout: float = 0.35) -> DeepfakeNet:
    return DeepfakeNet(ModelConfig(backbone=backbone, dropout=dropout))
