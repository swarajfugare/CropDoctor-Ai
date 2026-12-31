# CropDoctor AI — Official Logo & Brand Guide

## 1. Brand Identity Overview

CropDoctor AI's official brand mark combines a **leaf symbol** representing agriculture and crop health with an **embedded white medical cross** representing AI-assisted plant disease screening and care, paired with the **CropDoctor AI** wordmark.

- **Original Reference Asset:** `logo.webp` (`1024 × 1024`, preserved unchanged in repository root and backed up at `docs/branding/logo-original-reference/logo.webp`).
- **Scope:** Official brand assets for Android launcher, adaptive/monochrome icons, notification icons, splash/welcome screens, and Google Play Store listing.

---

## 2. Official Color Palette

Sampled directly from the official `logo.webp` reference artwork:

| Role | Hex | Usage |
| :--- | :--- | :--- |
| **Leaf Primary Green** | `#1CA24B` / `#19A24A` | Leaf symbol body & stem |
| **Cross White** | `#FFFFFF` | Interior medical cross inside leaf symbol |
| **Wordmark Dark Green** | `#185631` / `#195732` | `"CropDoctor"` text on light backgrounds |
| **Wordmark Bright Green** | `#2CC25F` / `#2DC560` | `"AI"` text accent (both light & dark variants) |
| **Dark-Mode Wordmark White** | `#FFFFFF` | `"CropDoctor"` text on dark green/charcoal surfaces |
| **Adaptive Icon Background** | `#F7FAF7` | Clean off-white adaptive launcher canvas |

---

## 3. Official Logo Variants & Asset Inventory

All exported assets live under `docs/branding/`:

### 3.1 Primary Full Logo (Light Backgrounds, Transparent)
- `docs/branding/primary/cropdoctor-logo-primary-1024w.png` — `1024 × 847` RGBA (`320,951` bytes)
- `docs/branding/primary/cropdoctor-logo-primary-512w.png` — `512 × 424` RGBA (`111,281` bytes)
- `docs/branding/primary/cropdoctor-logo-primary-256w.png` — `256 × 212` RGBA (`37,937` bytes)
- **Use on:** White, off-white (`#F7FAF7`), or very light neutral surfaces.

### 3.2 Dark-Background Full Logo (Transparent)
- `docs/branding/dark/cropdoctor-logo-dark-1024w.png` — `1024 × 847` RGBA (`235,634` bytes)
- `docs/branding/dark/cropdoctor-logo-dark-512w.png` — `512 × 424` RGBA (`84,115` bytes)
- `docs/branding/dark/cropdoctor-logo-dark-256w.png` — `256 × 212` RGBA (`29,325` bytes)
- **Use on:** Deep green (`#113821`), dark slate, or dark-mode headers where `#185631` text would lack contrast.

### 3.3 Symbol-Only Mark (Transparent Square)
- `docs/branding/symbol/cropdoctor-symbol-1024.png` — `1024 × 1024` RGBA (`246,586` bytes)
- `docs/branding/symbol/cropdoctor-symbol-512.png` — `512 × 512` RGBA (`92,739` bytes)
- `docs/branding/symbol/cropdoctor-symbol-256.png` — `256 × 256` RGBA (`29,384` bytes)
- **Use on:** App badges, avatars, favicons, splash/welcome badges, compact UI headers.

### 3.4 Monochrome Silhouettes
- `docs/branding/monochrome/cropdoctor-symbol-monochrome-white-512.png` — `512 × 512` RGBA (`27,413` bytes)
- `docs/branding/monochrome/cropdoctor-symbol-monochrome-dark-512.png` — `512 × 512` RGBA (`20,787` bytes)
- **Use on:** Android notification icons, themed monochrome launcher icons, single-color stamps.

### 3.5 Google Play Store Icon
- `docs/branding/play-store/cropdoctor-play-store-icon-512.png` — `512 × 512` RGBA (`78,334` bytes, `< 1 MB` Play Store limit)
- **Design:** Full-bleed `#F7FAF7` square canvas with centered official leaf+cross symbol sized with balanced breathing room.

### 3.6 Android App Resources (`docs/branding/android/` & `apps/android/app/src/main/res/`)
- **Adaptive Foreground:** `ic_launcher_foreground.png` (`432 × 432` RGBA, symbol centered within `~62%` safe zone) → `res/drawable-nodpi/ic_launcher_foreground.png`
- **Adaptive Monochrome (Android 13+ Themed Icons):** `ic_launcher_monochrome.png` (`432 × 432` RGBA) → `res/drawable-nodpi/ic_launcher_monochrome.png`
- **Adaptive Background:** `res/drawable/ic_launcher_background.xml` (`#F7FAF7`)
- **Adaptive Icon XMLs:** `res/mipmap-anydpi-v26/ic_launcher.xml` & `ic_launcher_round.xml`
- **Legacy Launcher Icons:** `res/mipmap-{mdpi,hdpi,xhdpi,xxhdpi,xxxhdpi}/ic_launcher.png` (`48`, `72`, `96`, `144`, `192` px)
- **Legacy Round Launcher Icons:** `res/mipmap-{mdpi,hdpi,xhdpi,xxhdpi,xxxhdpi}/ic_launcher_round.png` (`48`, `72`, `96`, `144`, `192` px)
- **Notification Small Icons (White Silhouette):** `res/drawable-{mdpi,hdpi,xhdpi,xxhdpi,xxxhdpi}/ic_notification_logo.png` (`24`, `36`, `48`, `72`, `96` px)
- **Splash & Welcome Brand Symbol:** `cropdoctor-splash-symbol-512.png` (`512 × 512` RGBA) → `res/drawable-nodpi/cropdoctor_brand_symbol.png`

---

## 4. Clear Space, Sizing & Usage Rules

- **Minimum Clear Space:** Maintain padding of at least `12%` of symbol width around the leaf mark on all sides (already baked into `cropdoctor-symbol-*`, `cropdoctor-play-store-icon-512.png`, and `ic_launcher_foreground.png` safe zone).
- **Minimum Display Sizes:**
  - Full lockup (symbol + wordmark): minimum `120 px` / `120 dp` wide so `"CropDoctor AI"` remains legible.
  - Symbol-only mark: legible down to `24 px` / `24 dp`; use the monochrome silhouette (`ic_notification_logo`) at `24 dp` status-bar sizes.
- **Do Not:**
  - Stretch, skew, or rotate the leaf symbol or wordmark.
  - Recolor the interior medical cross away from `#FFFFFF` on full-color variants.
  - Place the primary dark-green wordmark (`#185631`) on dark backgrounds (use the `dark/` variant instead).
  - Replace the official mark with generic vector icons (`Icons.Rounded.Eco`, etc.).

---

## 5. Visual Proof

A consolidated visual proof sheet covering all primary, dark, symbol, monochrome, Play Store, adaptive, notification, and small-size readability (`128px` → `24px`) variants is stored at:
- `docs/branding/previews/logo-preview-sheet.png` (`1400 × 1080` RGBA)
