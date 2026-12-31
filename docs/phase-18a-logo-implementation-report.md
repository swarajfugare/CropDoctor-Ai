# Phase 18A — Official Logo System & Android Brand Assets Implementation Report

## 1. Summary

Phase 18A extracted and standardized the official CropDoctor AI logo system from the repository's original `logo.webp` (`1024 × 1024`) reference artwork, exported all required brand, monochrome, Play Store, and Android launcher/notification assets under `docs/branding/`, integrated them into `apps/android`, and verified `testDebugUnitTest`, `lintDebug`, and `assembleDebug`.

Strict scope boundaries were preserved:
- `logo.webp` in the repository root was left untouched (and copied to `docs/branding/logo-original-reference/logo.webp`).
- No redesign of Android feature screens beyond brand symbol integration on Splash, Welcome, and Auth headers + notification small icon.
- No changes to `apps/web`, `apps/admin`, `services/api-node`, database, authentication logic, `key.properties`, or the upload keystore.

---

## 2. Source Logo Audit

- **Source file:** `logo.webp` (`1024 × 1024`)
- **Full artwork bounding box:** `(202, 256)` to `(821, 768)`
- **Leaf + medical cross symbol bounding box:** `(361, 256)` to `(662, 646)`
- **Wordmark bounding box:** `(202, 679)` to `(821, 768)`
- **Extracted official colors:**
  - Leaf green: `#1CA24B` / `#19A24A`
  - Interior medical cross: `#FFFFFF` (preserved opaque in full-color variants via row-wise green span isolation)
  - `"CropDoctor"` dark green: `#185631` / `#195732`
  - `"AI"` bright green: `#2CC25F` / `#2DC560`

---

## 3. Exported Branding Assets (`docs/branding/`)

| Category | File | Dimensions & Format | Size (bytes) |
| :--- | :--- | :--- | ---: |
| **Reference** | `logo-original-reference/logo.webp` | `1024 × 1024` RGB | 324,300 |
| **Primary (Light)** | `primary/cropdoctor-logo-primary-1024w.png` | `1024 × 847` RGBA | 320,951 |
| **Primary (Light)** | `primary/cropdoctor-logo-primary-512w.png` | `512 × 424` RGBA | 111,281 |
| **Primary (Light)** | `primary/cropdoctor-logo-primary-256w.png` | `256 × 212` RGBA | 37,937 |
| **Dark Background** | `dark/cropdoctor-logo-dark-1024w.png` | `1024 × 847` RGBA | 235,634 |
| **Dark Background** | `dark/cropdoctor-logo-dark-512w.png` | `512 × 424` RGBA | 84,115 |
| **Dark Background** | `dark/cropdoctor-logo-dark-256w.png` | `256 × 212` RGBA | 29,325 |
| **Symbol Only** | `symbol/cropdoctor-symbol-1024.png` | `1024 × 1024` RGBA | 246,586 |
| **Symbol Only** | `symbol/cropdoctor-symbol-512.png` | `512 × 512` RGBA | 92,739 |
| **Symbol Only** | `symbol/cropdoctor-symbol-256.png` | `256 × 256` RGBA | 29,384 |
| **Monochrome** | `monochrome/cropdoctor-symbol-monochrome-white-512.png` | `512 × 512` RGBA | 27,413 |
| **Monochrome** | `monochrome/cropdoctor-symbol-monochrome-dark-512.png` | `512 × 512` RGBA | 20,787 |
| **Play Store** | `play-store/cropdoctor-play-store-icon-512.png` | `512 × 512` RGBA | 78,334 |
| **Preview Sheet** | `previews/logo-preview-sheet.png` | `1400 × 1080` RGBA | 269,078 |
| **Android Splash** | `android/cropdoctor-splash-symbol-512.png` | `512 × 512` RGBA | 96,083 |
| **Android Adaptive** | `android/ic_launcher_foreground.png` | `432 × 432` RGBA | 40,573 |
| **Android Monochrome** | `android/ic_launcher_monochrome.png` | `432 × 432` RGBA | 15,402 |
| **Android Launcher** | `android/ic_launcher_{mdpi..xxxhdpi}.png` | `48..192` RGBA | 2,245 – 16,388 |
| **Android Round** | `android/ic_launcher_round_{mdpi..xxxhdpi}.png` | `48..192` RGBA | 2,401 – 16,895 |
| **Android Notification** | `android/ic_notification_logo_{mdpi..xxxhdpi}.png` | `24..96` RGBA | 844 – 3,831 |

Google Play Store icon (`cropdoctor-play-store-icon-512.png`) is `512 × 512` PNG at `78,334` bytes, well under Play Console's `1 MB` maximum.

---

## 4. Android Integration Changes (`apps/android`)

1. **Launcher & Adaptive Icon Resources:**
   - Removed legacy vector `apps/android/app/src/main/res/drawable/ic_launcher_foreground.xml`.
   - Added `res/drawable-nodpi/ic_launcher_foreground.png` (`432 × 432`) and `res/drawable-nodpi/ic_launcher_monochrome.png` (`432 × 432`).
   - Updated `res/drawable/ic_launcher_background.xml` fill color to `#F7FAF7`.
   - Updated `res/mipmap-anydpi-v26/ic_launcher.xml` and `ic_launcher_round.xml` to reference `@drawable/ic_launcher_foreground` and `<monochrome android:drawable="@drawable/ic_launcher_monochrome" />`.
   - Updated `res/mipmap-{mdpi,hdpi,xhdpi,xxhdpi,xxxhdpi}/ic_launcher.png` and `ic_launcher_round.png`.
2. **Notification Small Icon:**
   - Added `res/drawable-{mdpi,hdpi,xhdpi,xxhdpi,xxxhdpi}/ic_notification_logo.png`.
   - Updated `FollowUpReminderWorker.kt` to use `com.cropdoctor.ai.R.drawable.ic_notification_logo` instead of `android.R.drawable.ic_dialog_info`.
3. **Splash, Welcome & Auth Brand Symbol:**
   - Added `res/drawable-nodpi/cropdoctor_brand_symbol.png` (`512 × 512`).
   - Updated `SplashScreen()`, `WelcomeScreen()`, and `AuthScaffold()` in `AuthScreens.kt` to render `R.drawable.cropdoctor_brand_symbol` instead of `Icons.Rounded.Eco`.

---

## 5. Verification Results

- **Gradle verification (`cd apps/android && ./gradlew testDebugUnitTest lintDebug assembleDebug`):**
  - `testDebugUnitTest`: PASSED
  - `lintDebug`: PASSED
  - `assembleDebug`: PASSED
- **Visual verification:** `docs/branding/previews/logo-preview-sheet.png` inspected via `read_file` — all 10 cards and the `128px` → `24px` readability strip render cleanly with opaque white medical cross and no edge artifacts.

---

## 6. Limitations

- Verification was performed via unit tests, Android Lint, debug APK assembly, and visual inspection of the generated preview sheet; no physical device or emulator UI screenshot run was executed in this phase.
