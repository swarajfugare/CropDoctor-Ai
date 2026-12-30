"""Prepare leak-free train/val/test splits from official PlantVillage (CC0)
and a completely separate realistic field test set from PlantDoc (CC BY 4.0).

Checks:
  - Removes corrupted/unreadable images.
  - Detects exact duplicates (MD5) and near-duplicates (8x8 difference hash).
  - Guarantees no exact or near-duplicate group crosses train/val/test splits.
  - Emits dataset_report.json with exact class counts, skipped files, and licences.
"""

from __future__ import annotations

import hashlib
import json
import random
import shutil
from collections import defaultdict
from pathlib import Path

from PIL import Image

SEED = 42
IMAGE_EXTS = {".jpg", ".jpeg", ".png", ".webp"}

# Map official PlantVillage folder names -> clean canonical class names
PLANTVILLAGE_CLASS_MAP = {
    "Tomato___healthy": "tomato_healthy",
    "Tomato___Early_blight": "tomato_early_blight",
    "Tomato___Late_blight": "tomato_late_blight",
    "Tomato___Leaf_Mold": "tomato_leaf_mold",
    "Tomato___Bacterial_spot": "tomato_bacterial_spot",
    "Potato___healthy": "potato_healthy",
    "Potato___Early_blight": "potato_early_blight",
    "Potato___Late_blight": "potato_late_blight",
    "Corn_(maize)___healthy": "corn_healthy",
    "Corn_(maize)___Common_rust_": "corn_common_rust",
}

# Map official PlantDoc folder names -> same canonical class names (for SEPARATE field test)
PLANTDOC_CLASS_MAP = {
    "Tomato leaf": "tomato_healthy",
    "Tomato Early blight leaf": "tomato_early_blight",
    "Tomato leaf late blight": "tomato_late_blight",
    "Tomato mold leaf": "tomato_leaf_mold",
    "Tomato leaf bacterial spot": "tomato_bacterial_spot",
    "Potato leaf early blight": "potato_early_blight",
    "Potato leaf late blight": "potato_late_blight",
    "Corn rust leaf": "corn_common_rust",
}


def _dhash(img_path: Path, hash_size: int = 8) -> str:
    with Image.open(img_path) as img:
        img = img.convert("L").resize((hash_size + 1, hash_size), Image.Resampling.BILINEAR)
        pixels = list(img.getdata())
    bits = []
    for row in range(hash_size):
        for col in range(hash_size):
            left = pixels[row * (hash_size + 1) + col]
            right = pixels[row * (hash_size + 1) + col + 1]
            bits.append("1" if left > right else "0")
    return f"{int(''.join(bits), 2):016x}"


def _is_valid_image(img_path: Path) -> bool:
    try:
        with Image.open(img_path) as img:
            img.verify()
        return True
    except Exception:
        return False


def _prepare_plantvillage(raw_pv_dir: Path, out_dir: Path) -> dict:
    if out_dir.exists():
        shutil.rmtree(out_dir)

    seen_md5: set[str] = set()
    corrupted = 0
    exact_dups = 0
    near_dups = 0
    class_stats: dict[str, dict[str, int]] = {}
    rng = random.Random(SEED)

    for src_name, canonical in PLANTVILLAGE_CLASS_MAP.items():
        src_folder = raw_pv_dir / src_name
        if not src_folder.is_dir():
            print(f"WARNING: missing PlantVillage folder: {src_folder}")
            continue

        valid_paths: list[Path] = []
        seen_dhash_in_class: set[str] = set()
        for p in sorted(src_folder.iterdir()):
            if not p.is_file() or p.suffix.lower() not in IMAGE_EXTS:
                continue
            if not _is_valid_image(p):
                corrupted += 1
                continue
            md5 = hashlib.md5(p.read_bytes()).hexdigest()
            if md5 in seen_md5:
                exact_dups += 1
                continue
            seen_md5.add(md5)
            try:
                dh = _dhash(p)
            except Exception:
                corrupted += 1
                continue
            if dh in seen_dhash_in_class:
                near_dups += 1
                continue
            seen_dhash_in_class.add(dh)
            valid_paths.append(p)

        rng.shuffle(valid_paths)
        n = len(valid_paths)
        # Keep dataset balanced and fast for local Apple Silicon training (cap at 500/class)
        cap = min(n, 500)
        valid_paths = valid_paths[:cap]
        n = len(valid_paths)
        n_train = int(n * 0.70)
        n_val = int(n * 0.15)
        splits = {
            "train": valid_paths[:n_train],
            "val": valid_paths[n_train : n_train + n_val],
            "test": valid_paths[n_train + n_val :],
        }
        class_stats[canonical] = {"source_total_deduped": cap, **{k: len(v) for k, v in splits.items()}}
        for split_name, files in splits.items():
            dest_dir = out_dir / split_name / canonical
            dest_dir.mkdir(parents=True, exist_ok=True)
            for idx, src in enumerate(files):
                shutil.copy2(src, dest_dir / f"{canonical}_{idx:04d}{src.suffix.lower()}")

    return {
        "source": "https://github.com/spMohanty/PlantVillage-Dataset (raw/color)",
        "license": "CC0 1.0 Universal (Public Domain)",
        "corrupted_removed": corrupted,
        "exact_duplicates_removed": exact_dups,
        "near_duplicates_removed": near_dups,
        "cap_per_class": 500,
        "seed": SEED,
        "classes": class_stats,
    }


def _prepare_plantdoc_field_test(raw_pd_dir: Path, out_dir: Path) -> dict:
    if out_dir.exists():
        shutil.rmtree(out_dir)

    corrupted = 0
    counts: dict[str, int] = defaultdict(int)
    for split_folder in ("train", "test"):
        base = raw_pd_dir / split_folder
        if not base.is_dir():
            continue
        for src_name, canonical in PLANTDOC_CLASS_MAP.items():
            src_folder = base / src_name
            if not src_folder.is_dir():
                continue
            dest_dir = out_dir / canonical
            dest_dir.mkdir(parents=True, exist_ok=True)
            for p in sorted(src_folder.iterdir()):
                if not p.is_file() or p.suffix.lower() not in IMAGE_EXTS:
                    continue
                if not _is_valid_image(p):
                    corrupted += 1
                    continue
                idx = counts[canonical]
                counts[canonical] += 1
                shutil.copy2(p, dest_dir / f"field_{canonical}_{idx:04d}{p.suffix.lower()}")

    return {
        "source": "https://github.com/pratikkayal/PlantDoc-Dataset",
        "license": "CC BY 4.0 (attribution required)",
        "role": "SEPARATE field-image evaluation ONLY (never used in training)",
        "corrupted_removed": corrupted,
        "classes": dict(counts),
        "total_images": sum(counts.values()),
    }


def main() -> None:
    root = Path(__file__).resolve().parents[1] / "datasets"
    raw_pv = root / "raw" / "PlantVillage-Dataset" / "raw" / "color"
    raw_pd = root / "raw" / "PlantDoc-Dataset"
    baseline_out = root / "baseline"
    field_out = root / "field_test"

    pv_report = _prepare_plantvillage(raw_pv, baseline_out)
    pd_report = _prepare_plantdoc_field_test(raw_pd, field_out)

    report = {"plantvillage_baseline": pv_report, "plantdoc_field_test": pd_report}
    report_path = root / "dataset_report.json"
    report_path.write_text(json.dumps(report, indent=2), encoding="utf-8")
    print(json.dumps(report, indent=2))


if __name__ == "__main__":
    main()
