"""Image preprocessing helpers shared between training and inference."""

from __future__ import annotations

import io

import numpy as np
from PIL import Image, ImageOps

IMAGENET_MEAN = np.array([0.485, 0.456, 0.406], dtype=np.float32)
IMAGENET_STD = np.array([0.229, 0.224, 0.225], dtype=np.float32)
DEFAULT_IMAGE_SIZE = 224


def preprocess_image_bytes(
    image_bytes: bytes,
    size: int = DEFAULT_IMAGE_SIZE,
) -> np.ndarray:
    """Decode bytes, respect EXIF orientation, resize/crop, and normalize to CHW float32."""
    with Image.open(io.BytesIO(image_bytes)) as img:
        img = ImageOps.exif_transpose(img).convert("RGB")
        # Resize shorter side slightly larger then center-crop to square
        img = ImageOps.fit(img, (size, size), method=Image.Resampling.BILINEAR)
        arr = np.asarray(img, dtype=np.float32) / 255.0
    arr = (arr - IMAGENET_MEAN) / IMAGENET_STD
    chw = np.transpose(arr, (2, 0, 1))  # (3, H, W)
    return np.expand_dims(chw, axis=0)  # (1, 3, H, W)
