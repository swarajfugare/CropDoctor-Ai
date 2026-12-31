# CropDoctor AI — Marathi User Manuals Completion Report

**Date:** 2026-12-31  
**Language:** Marathi (Devanagari Unicode via `ITF Devanagari Marathi` / `Kohinoor Devanagari`)  
**Format:** A4 Portrait PDF (generated via headless Google Chrome from editable HTML+CSS)

---

## 1. Deliverables Generated

| Manual | PDF Output Path | Editable Source | Chapters | Pages |
|---|---|---|---|---|
| **Farmer User Manual (Marathi)** | [CropDoctor_AI_Farmer_User_Manual_Marathi.pdf](file:///Users/swarajfugare/Downloads/CropDoctor-Ai/docs/manuals/CropDoctor_AI_Farmer_User_Manual_Marathi.pdf) | [farmer-manual-mr.html](file:///Users/swarajfugare/Downloads/CropDoctor-Ai/docs/manuals/src/farmer-manual-mr.html) | 19 Chapters + Cover & TOC | 36 |
| **Super Admin User Manual (Marathi)** | [CropDoctor_AI_Super_Admin_User_Manual_Marathi.pdf](file:///Users/swarajfugare/Downloads/CropDoctor-Ai/docs/manuals/CropDoctor_AI_Super_Admin_User_Manual_Marathi.pdf) | [admin-manual-mr.html](file:///Users/swarajfugare/Downloads/CropDoctor-Ai/docs/manuals/src/admin-manual-mr.html) | 21 Chapters + Cover & TOC | 40+ |
| **Generator Script** | [build_manuals.py](file:///Users/swarajfugare/Downloads/CropDoctor-Ai/docs/manuals/src/build_manuals.py) | — | — | — |

---

## 2. Screenshots & Visual Assets Included
- Real Android emulator (`Pixel_8a`) captures in Marathi (`docs/manuals/assets/android/`):
  - `welcome.png`, `register.png`, `login.png`, `forgot_password.png`, `notification_permission.png`
- Real live website & Admin captures:
  - `docs/manuals/assets/android/website_download_mr.png` (`https://farmer.refixer.in/mr/download`)
  - `docs/manuals/assets/admin/admin_login.png` (`https://farmer.refixer.in/login`)
- Official brand assets & 3D illustrations (`docs/branding/dark/cropdoctor-logo-dark-512w.png`, `apps/web/public/screenshots/android-welcome.png`, `apps/web/public/images/*.webp`).

---

## 3. Factual Accuracy & Validation
- Documented only verified, implemented features across `apps/android`, `apps/admin`, `apps/web`, and `services/api-node`:
  - Accurately reflects the verification-free email+password+mobile Android & Web signup/login flow.
  - Clearly distinguishes AI preliminary screening & confidence scores from verified agricultural advisories.
  - Explicitly notes offline Room/WorkManager capabilities vs. live-internet requirements (AI Scan, Login, Weather).
  - Documents the newly implemented Super Admin Settings Control Center (17 sections, APK upload, runtime limits, audit history).
- Verified zero blank pages via `pypdf` and clean Devanagari Unicode rendering.
