"""Tests for real OpenCV image quality gate."""

from __future__ import annotations

import cv2
import numpy as np

from src.image_quality import assess_image_quality


def _encode_png(bgr: np.ndarray) -> bytes:
    ok, buf = cv2.imencode(".png", bgr)
    assert ok
    return buf.tobytes()


def _make_textured_green_leaf_image(size: int = 320) -> np.ndarray:
    img = np.full((size, size, 3), (40, 140, 50), dtype=np.uint8)
    # Add sharp vein/spot textures so Laplacian variance is realistic & high
    for y in range(20, size - 20, 16):
        cv2.line(img, (20, y), (size - 20, y), (30, 180, 40), 2)
    for x in range(20, size - 20, 24):
        cv2.circle(img, (x, size // 2), 6, (25, 110, 130), -1)
    return img


def test_accepts_clear_well_lit_leaf_like_image():
    res = assess_image_quality(_encode_png(_make_textured_green_leaf_image()))
    assert res.is_acceptable is True
    assert res.issues == []
    assert res.vegetation_ratio > 0.5


def test_rejects_corrupted_or_empty_image():
    assert "empty_file" in assess_image_quality(b"").issues
    assert "unreadable_image" in assess_image_quality(b"not-an-image").issues


def test_rejects_blurry_image():
    sharp = _make_textured_green_leaf_image()
    blurry = cv2.GaussianBlur(sharp, (35, 35), 15)
    res = assess_image_quality(_encode_png(blurry))
    assert res.is_acceptable is False
    assert "blurry_image" in res.issues


def test_rejects_dark_and_overexposed_images():
    dark = np.full((256, 256, 3), 10, dtype=np.uint8)
    assert "too_dark" in assess_image_quality(_encode_png(dark)).issues

    bright = np.full((256, 256, 3), 250, dtype=np.uint8)
    assert "overexposed" in assess_image_quality(_encode_png(bright)).issues


def test_rejects_low_resolution_and_non_plant_images():
    tiny = _make_textured_green_leaf_image(size=80)
    assert "low_resolution" in assess_image_quality(_encode_png(tiny)).issues

    blue_wall = np.full((300, 300, 3), (200, 100, 40), dtype=np.uint8)
    res = assess_image_quality(_encode_png(blue_wall))
    assert "no_plant_detected" in res.issues
