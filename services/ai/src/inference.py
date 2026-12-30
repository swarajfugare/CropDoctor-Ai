"""CropDoctor AI inference engine with honest untrained-model handling.

Rules enforced here:
  1. Image quality check runs FIRST. Unsuitable images never force a prediction.
  2. Real trained weights (`best_model.pt` + `model_metadata.json`) are required
     before emitting any disease prediction.
  3. If trained weights are missing, this engine returns `model_ready=False` and
     `predicted_issue="unable_to_identify_reliably"` — NEVER fake predictions.
  4. Predictions below `confidence_threshold` also abstain.
"""

from __future__ import annotations

import json
from dataclasses import asdict, dataclass, field
from pathlib import Path
from typing import Any

from src.image_quality import ImageQualityResult, assess_image_quality

UNKNOWN_ISSUE = "unable_to_identify_reliably"


@dataclass(frozen=True)
class InferenceResult:
    predicted_issue: str
    confidence: float | None
    is_low_confidence: bool
    model_ready: bool
    model_version: str
    limitations: str
    quality: dict[str, Any]
    top_predictions: list[dict[str, Any]] = field(default_factory=list)

    def to_dict(self) -> dict[str, Any]:
        return asdict(self)


class CropDiseaseInferenceEngine:
    """Runs OpenCV quality checks and real PyTorch classification when weights exist."""

    def __init__(
        self,
        model_dir: str | Path | None = None,
        confidence_threshold: float = 0.70,
    ) -> None:
        self.model_dir = Path(model_dir) if model_dir else None
        self.confidence_threshold = confidence_threshold
        self.model_ready = False
        self.model_version = "no-trained-model"
        self.classes: list[str] = []
        self._model = None
        self._torch = None

        self._try_load_model()

    def _try_load_model(self) -> None:
        if self.model_dir is None or not self.model_dir.is_dir():
            return
        meta_path = self.model_dir / "model_metadata.json"
        weights_path = self.model_dir / "best_model.pt"
        if not meta_path.is_file() or not weights_path.is_file():
            return

        metadata = json.loads(meta_path.read_text(encoding="utf-8"))
        classes = metadata.get("classes") or []
        if not classes:
            return

        try:
            import torch

            from src.model import build_mobilenetv3_classifier

            model = build_mobilenetv3_classifier(num_classes=len(classes), pretrained=False)
            model.load_state_dict(torch.load(weights_path, map_location="cpu"))
            model.eval()
            self._model = model
            self._torch = torch
            self.classes = list(classes)
            self.model_version = str(metadata.get("model_version", "mobilenetv3-small"))
            self.model_ready = True
        except Exception:
            self.model_ready = False

    def analyze(self, image_bytes: bytes) -> InferenceResult:
        quality: ImageQualityResult = assess_image_quality(image_bytes)
        if not quality.is_acceptable:
            return InferenceResult(
                predicted_issue=UNKNOWN_ISSUE,
                confidence=None,
                is_low_confidence=True,
                model_ready=self.model_ready,
                model_version=self.model_version,
                limitations=(
                    "Image quality check failed. Please retake a clear, well-lit photo "
                    "centered on the affected leaf."
                ),
                quality=quality.to_dict(),
            )

        if not self.model_ready or self._model is None or self._torch is None:
            return InferenceResult(
                predicted_issue=UNKNOWN_ISSUE,
                confidence=None,
                is_low_confidence=True,
                model_ready=False,
                model_version="no-trained-model",
                limitations=(
                    "Unable to identify the crop issue reliably: no trained crop-disease "
                    "model weights are currently loaded on this server. Image quality passed "
                    "and the scan can still be saved for later expert review."
                ),
                quality=quality.to_dict(),
            )

        from src.preprocessing import preprocess_image_bytes

        tensor = self._torch.from_numpy(preprocess_image_bytes(image_bytes))
        with self._torch.no_grad():
            logits = self._model(tensor)
            probs = self._torch.softmax(logits, dim=1)[0]
            top_k = min(3, len(self.classes))
            values, indices = self._torch.topk(probs, k=top_k)

        top_preds = [
            {"label": self.classes[int(idx)], "confidence": round(float(val), 4)}
            for val, idx in zip(values.tolist(), indices.tolist(), strict=True)
        ]
        best = top_preds[0]
        low_conf = best["confidence"] < self.confidence_threshold

        return InferenceResult(
            predicted_issue=UNKNOWN_ISSUE if low_conf else best["label"],
            confidence=best["confidence"],
            is_low_confidence=low_conf,
            model_ready=True,
            model_version=self.model_version,
            limitations=(
                "AI screening is decision support, not a guaranteed diagnosis. "
                "A confidence score is not the probability that the crop truly has the disease."
            ),
            quality=quality.to_dict(),
            top_predictions=top_preds,
        )
