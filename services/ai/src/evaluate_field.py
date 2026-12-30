"""Evaluate a trained model on the SEPARATE realistic PlantDoc field test set."""

from __future__ import annotations

import argparse
import json
from pathlib import Path

import torch
from sklearn.metrics import classification_report, confusion_matrix
from torch.utils.data import DataLoader
from torchvision import datasets, transforms

from src.model import build_mobilenetv3_classifier


def evaluate_field(model_dir: Path, field_dir: Path) -> None:
    meta_path = model_dir / "model_metadata.json"
    weights_path = model_dir / "best_model.pt"
    metadata = json.loads(meta_path.read_text(encoding="utf-8"))
    classes: list[str] = metadata["classes"]
    class_to_idx = {c: i for i, c in enumerate(classes)}

    eval_tf = transforms.Compose([
        transforms.Resize(256),
        transforms.CenterCrop(224),
        transforms.ToTensor(),
        transforms.Normalize([0.485, 0.456, 0.406], [0.229, 0.224, 0.225]),
    ])
    ds = datasets.ImageFolder(field_dir, transform=eval_tf)
    # Remap dataset local class indices to model's global class indices
    idx_map = {local_i: class_to_idx[name] for local_i, name in enumerate(ds.classes) if name in class_to_idx}

    device = torch.device("mps" if torch.backends.mps.is_available() else "cpu")
    model = build_mobilenetv3_classifier(num_classes=len(classes), pretrained=False).to(device)
    model.load_state_dict(torch.load(weights_path, map_location=device))
    model.eval()

    loader = DataLoader(ds, batch_size=32, shuffle=False, num_workers=0)
    y_true: list[int] = []
    y_pred: list[int] = []
    abstained = 0
    threshold = 0.70

    with torch.no_grad():
        for images, labels in loader:
            probs = torch.softmax(model(images.to(device)), dim=1).cpu()
            confs, preds = probs.max(dim=1)
            for lbl, pred, conf in zip(labels.tolist(), preds.tolist(), confs.tolist(), strict=True):
                if lbl not in idx_map:
                    continue
                y_true.append(idx_map[lbl])
                y_pred.append(pred)
                if conf < threshold:
                    abstained += 1

    present_labels = sorted(set(y_true))
    present_names = [classes[i] for i in present_labels]
    report = classification_report(
        y_true,
        y_pred,
        labels=present_labels,
        target_names=present_names,
        output_dict=True,
        zero_division=0,
    )
    cm = confusion_matrix(y_true, y_pred, labels=present_labels).tolist()
    field_metrics = {
        "dataset": "PlantDoc (CC BY 4.0) — SEPARATE realistic field test",
        "num_samples": len(y_true),
        "abstained_below_0_70": abstained,
        "abstention_rate": round(abstained / len(y_true), 4) if y_true else 0.0,
        "accuracy": report.get("accuracy"),
        "macro_avg": report.get("macro avg"),
        "weighted_avg": report.get("weighted avg"),
        "per_class": {name: report.get(name) for name in present_names},
        "labels_order": present_names,
        "confusion_matrix": cm,
    }
    metadata["field_test_metrics"] = field_metrics
    meta_path.write_text(json.dumps(metadata, indent=2), encoding="utf-8")
    print(json.dumps(field_metrics, indent=2))


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("--model-dir", default="models/mobilenetv3_v1")
    p.add_argument("--field-dir", default="datasets/field_test")
    args = p.parse_args()
    evaluate_field(Path(args.model_dir), Path(args.field_dir))
