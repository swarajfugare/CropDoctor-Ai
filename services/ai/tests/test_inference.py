"""Tests for CropDiseaseInferenceEngine honesty and quality gating."""

from __future__ import annotations

import cv2
import numpy as np

from src.inference import UNKNOWN_ISSUE, CropDiseaseInferenceEngine


def _make_clear_leaf_bytes() -> bytes:
    img = np.full((320, 320, 3), (40, 140, 50), dtype=np.uint8)
    for y in range(20, 300, 16):
        cv2.line(img, (20, y), (300, y), (30, 180, 40), 2)
    ok, buf = cv2.imencode(".png", img)
    assert ok
    return buf.tobytes()


def test_untrained_model_returns_honest_unable_to_identify():
    engine = CropDiseaseInferenceEngine(model_dir=None, confidence_threshold=0.70)
    result = engine.analyze(_make_clear_leaf_bytes())
    assert result.model_ready is False
    assert result.predicted_issue == UNKNOWN_ISSUE
    assert result.confidence is None
    assert result.is_low_confidence is True
    assert result.quality["is_acceptable"] is True
    assert "no trained" in result.limitations.lower()


def test_quality_gate_blocks_bad_image_before_inference():
    engine = CropDiseaseInferenceEngine(model_dir=None)
    result = engine.analyze(b"invalid-bytes")
    assert result.predicted_issue == UNKNOWN_ISSUE
    assert result.quality["is_acceptable"] is False
    assert "unreadable_image" in result.quality["issues"]
