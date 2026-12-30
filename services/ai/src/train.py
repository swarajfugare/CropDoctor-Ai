"""Leak-checked training, validation, and test pipeline for MobileNetV3-Small.

Produces:
  - best_model.pt
  - model.onnx (optional, if onnx export succeeds)
  - model_metadata.json (version, classes, dataset metadata, real evaluation metrics)
"""

from __future__ import annotations

import argparse
import hashlib
import json
from datetime import UTC, datetime
from pathlib import Path

import torch
from sklearn.metrics import classification_report, confusion_matrix
from torch import nn
from torch.utils.data import DataLoader
from torchvision import datasets, transforms

from src.model import build_mobilenetv3_classifier, export_to_onnx


def _check_duplicate_leakage(split_dirs: dict[str, Path]) -> int:
    """Hash images across splits to detect exact-duplicate leakage."""
    seen: dict[str, str] = {}
    duplicates = 0
    for split_name, split_dir in split_dirs.items():
        if not split_dir.is_dir():
            continue
        for img_path in split_dir.rglob("*"):
            if not img_path.is_file():
                continue
            digest = hashlib.md5(img_path.read_bytes()).hexdigest()
            prev = seen.get(digest)
            if prev is not None and prev != split_name:
                duplicates += 1
            else:
                seen[digest] = split_name
    return duplicates


def _evaluate(model: nn.Module, loader: DataLoader, device: torch.device, classes: list[str]):
    model.eval()
    y_true: list[int] = []
    y_pred: list[int] = []
    with torch.no_grad():
        for images, labels in loader:
            images = images.to(device)
            outputs = model(images)
            preds = outputs.argmax(dim=1).cpu().tolist()
            y_pred.extend(preds)
            y_true.extend(labels.tolist())
    report = classification_report(
        y_true, y_pred, target_names=classes, output_dict=True, zero_division=0
    )
    matrix = confusion_matrix(y_true, y_pred).tolist()
    return report, matrix


def train(args: argparse.Namespace) -> None:
    data_dir = Path(args.data_dir)
    out_dir = Path(args.output_dir)
    out_dir.mkdir(parents=True, exist_ok=True)

    train_dir = data_dir / "train"
    val_dir = data_dir / "val"
    test_dir = data_dir / "test"
    for d in (train_dir, val_dir, test_dir):
        if not d.is_dir():
            raise FileNotFoundError(f"Expected split directory missing: {d}")

    leaked = _check_duplicate_leakage({"train": train_dir, "val": val_dir, "test": test_dir})
    if leaked > 0 and not args.allow_duplicates:
        raise RuntimeError(f"Detected {leaked} exact duplicate image(s) across splits. Aborting.")

    mean, std = [0.485, 0.456, 0.406], [0.229, 0.224, 0.225]
    train_tf = transforms.Compose([
        transforms.RandomResizedCrop(224),
        transforms.RandomHorizontalFlip(),
        transforms.ColorJitter(brightness=0.2, contrast=0.2, saturation=0.2),
        transforms.ToTensor(),
        transforms.Normalize(mean, std),
    ])
    eval_tf = transforms.Compose([
        transforms.Resize(256),
        transforms.CenterCrop(224),
        transforms.ToTensor(),
        transforms.Normalize(mean, std),
    ])

    train_ds = datasets.ImageFolder(train_dir, transform=train_tf)
    val_ds = datasets.ImageFolder(val_dir, transform=eval_tf)
    test_ds = datasets.ImageFolder(test_dir, transform=eval_tf)
    classes = train_ds.classes

    device = torch.device(
        "mps" if torch.backends.mps.is_available()
        else ("cuda" if torch.cuda.is_available() else "cpu")
    )
    train_loader = DataLoader(train_ds, batch_size=args.batch_size, shuffle=True, num_workers=0)
    val_loader = DataLoader(val_ds, batch_size=args.batch_size, shuffle=False, num_workers=0)
    test_loader = DataLoader(test_ds, batch_size=args.batch_size, shuffle=False, num_workers=0)

    model = build_mobilenetv3_classifier(num_classes=len(classes), pretrained=True).to(device)
    criterion = nn.CrossEntropyLoss()
    optimizer = torch.optim.AdamW(model.parameters(), lr=args.lr)

    best_val_f1 = -1.0
    best_path = out_dir / "best_model.pt"

    for epoch in range(1, args.epochs + 1):
        model.train()
        running_loss = 0.0
        for images, labels in train_loader:
            images, labels = images.to(device), labels.to(device)
            optimizer.zero_grad()
            loss = criterion(model(images), labels)
            loss.backward()
            optimizer.step()
            running_loss += loss.item() * images.size(0)

        val_report, _ = _evaluate(model, val_loader, device, classes)
        val_f1 = float(val_report["macro avg"]["f1-score"])
        print(f"Epoch {epoch}/{args.epochs} | loss={running_loss / len(train_ds):.4f} | val_macro_f1={val_f1:.4f}")
        if val_f1 > best_val_f1:
            best_val_f1 = val_f1
            torch.save(model.state_dict(), best_path)

    model.load_state_dict(torch.load(best_path, map_location=device))
    test_report, test_cm = _evaluate(model, test_loader, device, classes)

    onnx_exported = False
    try:
        export_to_onnx(model.to("cpu"), out_dir / "model.onnx")
        onnx_exported = True
    except Exception as exc:
        print(f"ONNX export skipped: {exc}")

    metadata = {
        "model_version": args.version,
        "architecture": "mobilenet_v3_small",
        "trained_at": datetime.now(UTC).isoformat(),
        "classes": classes,
        "duplicate_images_across_splits": leaked,
        "onnx_exported": onnx_exported,
        "test_metrics": {
            "accuracy": test_report.get("accuracy"),
            "macro_avg": test_report.get("macro avg"),
            "weighted_avg": test_report.get("weighted avg"),
            "per_class": {c: test_report.get(c) for c in classes},
            "confusion_matrix": test_cm,
        },
        "limitations": (
            "Model confidence is not a calibrated probability of disease. "
            "Validate on real field images before deployment."
        ),
    }
    (out_dir / "model_metadata.json").write_text(json.dumps(metadata, indent=2), encoding="utf-8")
    print(f"Saved model & metadata to {out_dir}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Train CropDoctor AI baseline classifier")
    parser.add_argument("--data-dir", required=True)
    parser.add_argument("--output-dir", default="models/mobilenetv3_v1")
    parser.add_argument("--version", default="mobilenetv3-small-v1")
    parser.add_argument("--epochs", type=int, default=10)
    parser.add_argument("--batch-size", type=int, default=32)
    parser.add_argument("--lr", type=float, default=1e-4)
    parser.add_argument("--allow-duplicates", action="store_true")
    train(parser.parse_args())
