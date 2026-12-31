# CropDoctor AI — Farmer-Friendly Scan Report UX & Short-Link Sharing Redesign

**Application ID:** `com.cropdoctor.ai`  
**Version:** `0.9.0-rc1` (`versionCode = 1`)  

---

## 1. Original UX & Sharing Problems Identified
1. **Unclear Information Hierarchy:** Farmers had to scroll past a feedback card and two long expanded technical sections before seeing a single clear first step.
2. **Feedback Interrupting Reading Flow:** The feedback prompt appeared near the top before the farmer had read treatment or next-step guidance.
3. **Long Public Share URLs:** `POST /api/v1/scans/:scan_id/share` embedded the entire compressed JSON payload (`v1.<deflate>.<hmac>`), producing ~1,000+ character URLs unsuitable for SMS/WhatsApp/print.
4. **English-Only Public Share Web Page:** `apps/web/src/app/report/share/[token]/page.tsx` used hardcoded English section labels even for Marathi (`mr`) and Hindi (`hi`) reports.
5. **Share Image Gaps:** `ScanShareImageGenerator.kt` did not include the original scanned crop photo, used a fixed `y` offset for the disclaimer that risked overlap on long Devanagari text, and lacked a live share preview modal before launching Android's share sheet.

---

## 2. New Farmer-Friendly Report Hierarchy (`ScanReportDetailScreen.kt`)
- **A. What Was Found?** (`report_what_was_found`): Scanned crop photo, localized disease title, scientific name, crop/category/severity/affected-part chips, plain summary, confidence bar + explanation, and expert-confirmation notice when needed.
- **B. What Should I Do First?** (`report_first_action_title`): Highlighted green "Start Here" card surfacing the single most important immediate action.
- **C. How to Treat It?** (`report_how_to_treat_title`): Expandable (open by default) card grouping Immediate Actions, Organic & Preventive Care, and Agricultural Medicine & Safety precautions.
- **D. Understand the Problem** (`report_understand_problem_title`): Expandable (collapsed by default for progressive disclosure) card with overview, severity reason, symptoms, possible causes, and crop impact.
- **E. What Next? — Action Plan** (`report_action_plan_title`): Interactive persisted checklist organized into Today, Next 3 Days, Next 7 Days, and Follow-up Inspection with a live completion counter (`report_checklist_progress`).
- **F. Ask AI About This Report** (`report_ask_ai_title` / `report_ask_ai_subtitle`): Report-scoped AI chat with localized quick-question chips.
- **G. Feedback**: Placed after actionable guidance; collapses into a calm confirmation (`report_feedback_thanks`) once submitted.
- **H. Share Preview Dialog (`ShareReportPreviewDialog`)**: Displays the generated `1080 x 1350` report card preview, the short public link (`https://farmer.refixer.in/r/<code>`), a primary **Share Now** button (`Intent.createChooser` with `FileProvider` URI + localized text), and **Revoke Share Link** when active.

---

## 3. Redesigned 1080 × 1350 Share Report Image (`ScanShareImageGenerator.kt`)
- Renders a `1080 x 1350` PNG card featuring:
  - Gradient green header with official CropDoctor AI logo, localized heading (`report_share_heading`), crop name, and date.
  - Center-cropped rounded **original scanned crop photo** (with a clean leaf-symbol placeholder when offline).
  - Localized diagnosis title, severity & confidence line, confidence explanation, summary, and up to 3 top recommended actions (`report_share_recommended_actions`).
  - Bounded `StaticLayout` text (`TextUtils.TruncateAt.END`) preventing overlap with the pinned amber disclaimer box.
  - Footer pill showing the short public report link.

---

## 4. Short & Secure Report Links (`/r/:code`)
- **Format:** `https://farmer.refixer.in/r/<12-char-base64url>` (e.g., `https://farmer.refixer.in/r/Ab7Kx9Pq2Rm4`).
- **Entropy & Security (`shareTokenService.ts`):**
  - Generated using `crypto.randomBytes(9).toString("base64url")` (72 bits of cryptographic randomness).
  - Stored as `HMAC-SHA256(secret, code)` (`short_code_hash`) inside `scan_reports.inference_meta.share_state` (plus `ShortShareStore` in-memory cache), never storing raw codes, user IDs, or scan IDs in public URLs.
  - Enforces 30-day expiry and immediate revocation via `DELETE /api/v1/scans/:scan_id/share`.
- **Backward Compatibility:**
  - Legacy `v1.<deflate>.<hmac>` tokens continue resolving on `GET /api/v1/public/shared-reports/:token` and `/report/share/[token]`.
- **Public Web Page (`apps/web/src/components/SharedReportView.tsx`, `/r/[code]`, `/report/share/[token]`):**
  - Mobile-responsive, localized in `mr`, `hi`, and `en` matching `report.language`, displaying only intentionally shared non-PII data.

---

## 5. Verification & Build Results
- **Node API (`services/api-node`):** `npm run typecheck && npm test` -> **15 test files, 64/64 tests passed** (including `tests/shortShare.test.ts`).
- **Public Website (`apps/web`):** `npx tsc --noEmit && npm run build` -> **0 errors**, `/r/[code]` and `/report/share/[token]` built cleanly.
- **Android (`apps/android`):** `./gradlew testDebugUnitTest lintDebug assembleDebug assembleRelease` -> **BUILD SUCCESSFUL** (includes `ScanReportRedesignTest.kt`).
- **Artifacts:**
  - Debug APK: `apps/android/app/build/outputs/apk/debug/app-debug.apk` (`22M`)
  - Signed Release APK: `apps/android/app/build/outputs/apk/release/app-release.apk` (`3.3M`)
  - Release Signing Cert SHA-256: `53c5899a55e08bd8c886afe87292e04263d808208e0602c66837079ea3a27f63`
- **Emulator QA (`Pixel_8a`):** Installed `app-debug.apk`, launched `com.cropdoctor.ai`, and verified rendering at `640x1280 @ 1.3x` and `1080x2400 @ 1.0x`.
- **Limitation:** Only unauthenticated onboarding/welcome screens were visually captured on `Pixel_8a` because no farmer test credentials are stored in the workspace; authenticated report screens and share preview UI are verified via Kotlin compilation, unit tests, and Android Lint.
