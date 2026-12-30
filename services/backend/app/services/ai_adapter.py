"""Adapter connecting FastAPI backend to services/ai inference engine."""

from __future__ import annotations

import sys
from functools import lru_cache
from pathlib import Path
from typing import Any

from app.core.config import Settings

# Make `services/ai` importable as `src.*` without duplicating computer-vision code.
_AI_SERVICE_ROOT = Path(__file__).resolve().parents[4] / "services" / "ai"
if str(_AI_SERVICE_ROOT) not in sys.path:
    sys.path.insert(0, str(_AI_SERVICE_ROOT))


class CropDiseaseAIAdapter:
    """Thin wrapper over CropDiseaseInferenceEngine."""

    def __init__(self, model_dir: str | None, confidence_threshold: float) -> None:
        from src.inference import CropDiseaseInferenceEngine

        self._engine = CropDiseaseInferenceEngine(
            model_dir=model_dir,
            confidence_threshold=confidence_threshold,
        )

    @property
    def model_ready(self) -> bool:
        return self._engine.model_ready

    def analyze(self, image_bytes: bytes) -> dict[str, Any]:
        return self._engine.analyze(image_bytes).to_dict()


@lru_cache
def _cached_adapter(model_dir: str, threshold: float) -> CropDiseaseAIAdapter:
    return CropDiseaseAIAdapter(
        model_dir=model_dir or None,
        confidence_threshold=threshold,
    )


def get_ai_adapter(settings: Settings) -> CropDiseaseAIAdapter:
    return _cached_adapter(settings.ai_model_dir or "", settings.ai_confidence_threshold)
