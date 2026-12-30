# CropDoctor AI — AI / ML Service (`services/ai`)

Provides real OpenCV image-quality gating, PyTorch `MobileNetV3-Small` transfer-learning training & evaluation scripts, ONNX export, and an honest inference wrapper.

## Key Modules

- `src/image_quality.py` — OpenCV quality gate (format/decode, resolution, blur/Laplacian variance, brightness/exposure, vegetation/leaf presence check).
- `src/preprocessing.py` — EXIF-aware RGB image loading and `224x224` tensor/numpy normalization.
- `src/model.py` — `MobileNetV3-Small` classifier factory and ONNX export helper.
- `src/train.py` — Leak-checked train/val/test training, per-class precision/recall/F1, confusion matrix, checkpoint + `model_metadata.json`.
- `src/inference.py` — Loads real trained weights if present; **honestly reports `model_ready=false` / `unable_to_identify_reliably` when weights are not yet trained** (zero fake predictions).

## Training Usage (Once Licensed Dataset Is Downloaded)

Expected directory layout under `services/ai/datasets/` (gitignored):

```text
services/ai/datasets/baseline/
├── train/<class_name>/*.jpg
├── val/<class_name>/*.jpg
└── test/<class_name>/*.jpg
```

Run training:

```bash
cd services/ai
.venv/bin/python -m src.train \
  --data-dir datasets/baseline \
  --output-dir models/mobilenetv3_v1 \
  --epochs 10 \
  --batch-size 32
```

Then point `services/backend/.env` (`AI_MODEL_DIR`) to `services/ai/models/mobilenetv3_v1`.
