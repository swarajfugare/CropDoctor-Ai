"""Real OpenCV image-quality gate run BEFORE crop disease model inference.

Detects:
  - Corrupted or unsupported image formats
  - Very low resolution images
  - Blurry images (variance of Laplacian)
  - Very dark / underexposed images
  - Overexposed / washed-out images
  - Likely non-plant / no visible leaf imagery (HSV vegetation heuristic)
"""

from __future__ import annotations

from dataclasses import asdict, dataclass, field
from typing import Any

import cv2
import numpy as np


@dataclass(frozen=True)
class ImageQualityConfig:
    min_width: int = 160
    min_height: int = 160
    blur_laplacian_threshold: float = 40.0
    min_mean_brightness: float = 35.0
    max_mean_brightness: float = 225.0
    max_overexposed_ratio: float = 0.45
    min_vegetation_ratio: float = 0.08


@dataclass(frozen=True)
class ImageQualityResult:
    is_acceptable: bool
    width: int
    height: int
    blur_score: float
    mean_brightness: float
    overexposed_ratio: float
    vegetation_ratio: float
    issues: list[str] = field(default_factory=list)
    guidance: list[str] = field(default_factory=list)

    def to_dict(self) -> dict[str, Any]:
        return asdict(self)


def assess_image_quality(
    image_bytes: bytes,
    config: ImageQualityConfig | None = None,
) -> ImageQualityResult:
    """Decode image bytes with OpenCV and compute objective quality metrics."""
    cfg = config or ImageQualityConfig()
    if not image_bytes:
        return ImageQualityResult(
            is_acceptable=False,
            width=0,
            height=0,
            blur_score=0.0,
            mean_brightness=0.0,
            overexposed_ratio=0.0,
            vegetation_ratio=0.0,
            issues=["empty_file"],
            guidance=["Please capture or select a valid leaf photo."],
        )

    np_buf = np.frombuffer(image_bytes, dtype=np.uint8)
    bgr = cv2.imdecode(np_buf, cv2.IMREAD_COLOR)
    if bgr is None or bgr.size == 0:
        return ImageQualityResult(
            is_acceptable=False,
            width=0,
            height=0,
            blur_score=0.0,
            mean_brightness=0.0,
            overexposed_ratio=0.0,
            vegetation_ratio=0.0,
            issues=["unreadable_image"],
            guidance=["Image format is unsupported or corrupted. Use JPEG, PNG, or WebP."],
        )

    height, width = bgr.shape[:2]
    gray = cv2.cvtColor(bgr, cv2.COLOR_BGR2GRAY)
    blur_score = float(cv2.Laplacian(gray, cv2.CV_64F).var())
    mean_brightness = float(np.mean(gray))
    overexposed_ratio = float(np.mean(gray >= 245))

    # HSV vegetation coverage heuristic: green healthy leaves + yellow/brown diseased tissue
    hsv = cv2.cvtColor(bgr, cv2.COLOR_BGR2HSV)
    # Green range
    mask_green = cv2.inRange(hsv, np.array([25, 30, 25]), np.array([95, 255, 255]))
    # Yellow/amber/brown leaf-spot range
    mask_yellow_brown = cv2.inRange(hsv, np.array([8, 40, 30]), np.array([30, 255, 240]))
    mask_veg = cv2.bitwise_or(mask_green, mask_yellow_brown)
    vegetation_ratio = float(np.count_nonzero(mask_veg) / mask_veg.size)

    issues: list[str] = []
    guidance: list[str] = []

    if width < cfg.min_width or height < cfg.min_height:
        issues.append("low_resolution")
        guidance.append("Image resolution is too low. Move closer and use a clearer camera photo.")

    if blur_score < cfg.blur_laplacian_threshold:
        issues.append("blurry_image")
        guidance.append("Photo looks blurry. Hold the camera steady and tap the leaf to focus.")

    if mean_brightness < cfg.min_mean_brightness:
        issues.append("too_dark")
        guidance.append("Photo is too dark. Capture the leaf in natural daylight.")

    if mean_brightness > cfg.max_mean_brightness or overexposed_ratio > cfg.max_overexposed_ratio:
        issues.append("overexposed")
        guidance.append("Photo is overexposed. Avoid harsh direct glare or camera flash.")

    if vegetation_ratio < cfg.min_vegetation_ratio:
        issues.append("no_plant_detected")
        guidance.append("No clear plant or leaf detected. Frame the affected leaf in the center.")

    return ImageQualityResult(
        is_acceptable=len(issues) == 0,
        width=width,
        height=height,
        blur_score=round(blur_score, 2),
        mean_brightness=round(mean_brightness, 2),
        overexposed_ratio=round(overexposed_ratio, 4),
        vegetation_ratio=round(vegetation_ratio, 4),
        issues=issues,
        guidance=guidance,
    )
