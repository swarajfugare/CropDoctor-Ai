"""PyTorch MobileNetV3-Small baseline classifier and ONNX export helper."""

from __future__ import annotations

from pathlib import Path

import torch
from torch import nn
from torchvision import models


def build_mobilenetv3_classifier(num_classes: int, pretrained: bool = True) -> nn.Module:
    """Construct a MobileNetV3-Small image classifier for crop disease screening."""
    weights = models.MobileNet_V3_Small_Weights.DEFAULT if pretrained else None
    model = models.mobilenet_v3_small(weights=weights)
    in_features = model.classifier[3].in_features
    model.classifier[3] = nn.Linear(in_features, num_classes)
    return model


def export_to_onnx(
    model: nn.Module,
    output_path: Path,
    image_size: int = 224,
) -> Path:
    """Export trained PyTorch model to ONNX format for portable CPU/mobile inference."""
    model.eval()
    dummy_input = torch.randn(1, 3, image_size, image_size)
    output_path.parent.mkdir(parents=True, exist_ok=True)
    torch.onnx.export(
        model,
        dummy_input,
        str(output_path),
        input_names=["input"],
        output_names=["logits"],
        dynamic_axes={"input": {0: "batch_size"}, "logits": {0: "batch_size"}},
        opset_version=17,
    )
    return output_path
