# AI Dataset Research, Licences & Baseline Model Plan

> **Honesty invariant:** No model accuracy numbers are claimed until trained and evaluated on a real, held-out, leak-free split. No unsupported crops or diseases may be claimed as supported.

## 1. Public Dataset Evaluation

| Dataset | Authors / Venue | Primary Licence | Commercial Use | Image Environment | Approximate Scale | Caveats |
|---|---|---|---|---|---|---|
| **PlantVillage** | Mohanty, Hughes, Salathé (2015/2016) | **CC0 1.0 Universal** (Public Domain) | Permitted (primary release) | Controlled / uniform background | ~54,305 images, 14 crops, 38 classes | Lab-to-field domain gap; some third-party Kaggle mirrors mislabel as CC BY-NC-SA — verify primary CC0 source before downloading. |
| **PlantDoc** | Singh, Kayal et al. (CoDS-COMAD 2020) | **CC BY 4.0** (attribution required) | Permitted with credit | Real-world field / web imagery | ~2,598 images, 13 species, 27 classes | Variable framing/noise; ideal as a realistic field validation/test benchmark. |
| **FieldPlant** | Moupojou et al. (IEEE Access 2023) | **CC BY 4.0** (attribution required) | Permitted with credit | Real-world field images (pathologist-annotated) | 5,170 images, 8,629 leaf annotations (cassava, corn, tomato) | Strongest field realism for tomato and corn/maize evaluation. |

## 2. Recommended Initial Supported Scope (MVP Baseline)

Start with a focused, high-overlap baseline set where **both** controlled training images (`PlantVillage`, CC0) and realistic field evaluation images (`PlantDoc` / `FieldPlant`, CC BY 4.0) exist:

1. `tomato_healthy`
2. `tomato_early_blight`
3. `tomato_late_blight`
4. `tomato_leaf_mold`
5. `tomato_bacterial_spot`
6. `potato_healthy`
7. `potato_early_blight`
8. `potato_late_blight`
9. `corn_healthy`
10. `corn_common_rust`

*(Any crop or image outside this trained list — or scoring below `AI_CONFIDENCE_THRESHOLD` — must route to `unable_to_identify_reliably`.)*

## 3. Baseline Model Architecture & Training Protocol

- **Backbone:** `MobileNetV3-Small` (PyTorch `torchvision.models.mobilenet_v3_small`) with transfer learning.
- **Input:** `224 × 224` RGB normalized with ImageNet statistics.
- **Leakage prevention:** MD5/perceptual hash deduplication check across `train` / `val` / `test` splits (`70% / 15% / 15%` stratified).
- **Metrics required before enabling predictions:**
  - Overall accuracy, macro/weighted precision, recall, F1 score.
  - Per-class precision, recall, F1, and confusion matrix.
  - Separate held-out field-image evaluation (PlantDoc / FieldPlant subset).
- **Export:** PyTorch checkpoint (`.pt`) + optional ONNX (`model.onnx`) alongside `model_metadata.json`.

## 5. Actual Phase 4.1 Baseline Evaluation Results (`mobilenetv3-small-v1`)

Trained on Apple Silicon MPS (`torch 2.16.0`, 8 epochs, AdamW `lr=3e-4`, batch size `32`, duration `1m57s`, `seed=42`).

### Dataset Splits (`services/ai/datasets/dataset_report.json`)
- **PlantVillage (CC0 1.0):** `4,652` deduplicated images across 10 classes (`train=3,256`, `val=697`, `test=699`). Removed `14` exact MD5 duplicates and `3` dHash near-duplicates; `0` corrupted; `0` cross-split duplicates. Note: `potato_healthy` has only `152` images (`106/22/24`).
- **PlantDoc (CC BY 4.0) — SEPARATE field test only:** `800` real field images across 8 overlapping classes (never used in training).

### Held-Out PlantVillage Test Set (`n=699`, controlled background)
- **Accuracy:** `98.71%` (`0.9871`)
- **Macro F1:** `0.9866`

### Separate PlantDoc Realistic Field Test (`n=800`, real field conditions)
- **Accuracy (weighted recall):** `32.75%` (`262 / 800`)
- **Macro F1:** `0.2820`
- **Weighted F1:** `0.2994`
- **Abstention rate (`confidence < 0.70`):** `28.12%` (`225 / 800`)
- **Strongest class:** `corn_common_rust` (`F1=0.7488`, `P=0.8316`, `R=0.6810`).
- **Weakest classes:** `tomato_healthy` (`F1=0.0597`), `tomato_bacterial_spot` (`F1=0.1311`), `potato_late_blight` (`F1=0.1384`).

**Critical finding:** Strong PlantVillage accuracy does **not** transfer directly to real field imagery. The model is **not yet field-validated** for reliable farmer diagnosis and must remain framed as an experimental screening tool until fine-tuned on licensed real-field datasets (`PlantDoc` train split / `FieldPlant`).

## 4. Scientific & Safety Boundaries

- Classifier confidence is **not** the calibrated probability that a crop truly has a disease.
- Simple classification does **not** estimate disease severity.
- Do **not** generate pesticide dosages or chemical prescriptions from AI output; map predictions only to reviewed `disease_knowledge` and `advisory_content` records with source references and review dates.
