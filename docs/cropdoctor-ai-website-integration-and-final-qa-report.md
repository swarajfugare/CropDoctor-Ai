# CropDoctor AI — Website, Admin, Analytics & Android Integration Report

**Date:** 2026-12-31  
**Branch:** `main`  
**Production Domain:** `https://farmer.refixer.in`  
**Production API:** `https://farmer.refixer.in/api/v1`

---

## 1. Summary of Changes Implemented

### 1.1 Admin Announcements & Cross-Platform Delivery
- **Admin Panel (`apps/admin/src/app/announcements/page.tsx`):**
  - Auto-generates URL-safe `slug` from `title` when left blank (or until manually edited).
  - Added `category`, `featured_image`, `start_date` / `end_date` scheduling, `cta_text`, and `cta_url` inputs.
  - Added full **Edit** mode (`updateAdminAnnouncement`) and explicit **Publish / Unpublish** status controls.
  - Added inline form validation and error banner (`formError`).
  - Added optional **"Also send Android Push Notification (FCM) to farmers upon publishing"** checkbox (`sendAdminNotification` with `category: "announcements"`), reporting publication status separately from FCM delivery counts (`delivered_count` / `failed_count` or unconfigured status).
- **Backend (`services/api-node/src/repositories/publicRepo.ts`):**
  - Updated `listPublishedAnnouncements` to enforce `start_date` and `end_date` active window filtering so scheduled or expired announcements do not appear prematurely or linger on public endpoints.
- **Public Website (`apps/web/src/app/[lang]/page.tsx`):**
  - Fetches and displays active published announcements in the farmer's selected language (`mr`, `hi`, `en`) alongside advisories.
- **Android App (`ApiServices.kt`, `Phase5Dtos.kt`, `Phase5Models.kt`, `Phase5Repository.kt`, `Phase5ViewModel.kt`, `DashboardScreen.kt`, `values*/strings.xml`):**
  - Added `GET public/announcements` client integration and expandable **Platform Announcements** cards on the Farmer Dashboard (`DashboardScreen`) in English, Hindi, and Marathi.

### 1.2 Admin Analytics & Dashboard Charts
- **Backend (`services/api-node/src/repositories/adminRepo.ts`):**
  - Extended `getAnalytics` to return continuous 14-day (or filtered range, up to 31 days) zero-filled timelines for both `scans_by_day` and `farmers_by_day`.
  - Added real database-backed `scans_by_confidence` (`High (80%+)`, `Medium (60-79%)`, `Low (<60%)`) and `expenses_by_month` (`amount_inr` grouped by `YYYY-MM`).
- **Admin Charts (`apps/admin/src/components/SvgCharts.tsx`, `apps/admin/src/app/analytics/page.tsx`, `apps/admin/src/app/page.tsx`, `apps/admin/src/lib/adminApi.ts`):**
  - Used `React.useId()` for SVG gradient IDs in `DailyBarChart` and `LineTrendChart` to prevent DOM gradient ID collisions when multiple charts render on the same page.
  - Deduplicated Y-axis ticks in `LineTrendChart` when `maxVal === 1`, and omitted zero-height bars in `DailyBarChart`.
  - Added **Farmer Registration Trend**, **AI Confidence Distribution**, and **Monthly Expenses (INR)** charts to `/analytics` and **Farmer Registrations (Daily)** to the main Dashboard overview (`/`).

### 1.3 Public Website About Us, Developer Profile & Download UX
- **About Us (`apps/web/src/app/[lang]/about/page.tsx`):**
  - Rebuilt in Marathi, Hindi, and English using `CropDoctor_AI_Complete_Project_Plan.pdf`:
    - Digital Farm Health Record vision & the 4 core farmer questions.
    - AI boundaries & scientific honesty (confidence is not disease probability, abstention on unclear images, no fabricated chemical dosages).
    - System architecture overview and Implemented (Phase 1 MVP) vs Planned (Phase 2 & 3) roadmap.
    - **Developer Profile** card featuring initials badge (`SS`), **Sanskar Suryawanshi**, **Developer of CropDoctor AI**, **Bharti Vidyapeeth College of Engineering**, and verified project contributions.
- **Download Page (`apps/web/src/app/[lang]/download/page.tsx`):**
  - Added localized **How to Install on Android** steps, **Permissions Used by the App**, and **Last Updated** date alongside package ID, version, size, and SHA-256 checksum.

### 1.4 Android App Links
- **Android (`apps/android/app/src/main/AndroidManifest.xml`):**
  - Added `android:autoVerify="true"` App Links `<intent-filter>` for `https://farmer.refixer.in` (`/scan`, `/reports`, `/announcements`, `/mr/advisories`, `/hi/advisories`, `/en/advisories`).
- **Website (`apps/web/public/.well-known/assetlinks.json`):**
  - Published Digital Asset Links manifest for `com.cropdoctor.ai` with the release APK signing certificate SHA-256 fingerprint (`53:C5:89:9A:55:E0:8B:D8:C8:86:AF:E8:72:92:E0:42:63:D8:08:20:8E:06:02:C6:68:37:07:9E:A3:A2:7F:63`).

---

## 2. Verification Results

| Component | Command | Result |
|---|---|---|
| `services/api-node` | `npm run typecheck && npm test && npm run build` | **Passed** — 21 test files, 73/73 tests passed; TypeScript build clean |
| `apps/admin` | `npm run typecheck && npm run build` | **Passed** — 22/22 routes built cleanly |
| `apps/web` | `npm run typecheck && npm run build` | **Passed** — 48/48 routes built cleanly |
| `apps/android` | `./gradlew testDebugUnitTest lintDebug assembleRelease` | **Passed** — `BUILD SUCCESSFUL` in 33s |
| Packaging | `node scripts/sync-release-apk.mjs && node scripts/prepare-hostinger-output.mjs` | **Passed** — APK synced & `hostinger-output/` staged |

### Verified Signed Release APK
- **File:** `apps/web/public/downloads/cropdoctor-ai-latest.apk`
- **Package ID:** `com.cropdoctor.ai` (`v0.9.0-rc1`, build `1`)
- **Size:** `3,846,727` bytes
- **SHA-256:** `759ee091b7f6da21ac514a309f7bb62c304ba3d0804ca48e4614a31ec3ac978c`

---

## 3. Owner Manual Verification Steps
1. Wait ~1–2 minutes after GitHub push for Hostinger's automatic `main` deployment to complete.
2. Verify live endpoints:
   - `https://farmer.refixer.in/mr/about` (About Us & Developer Profile)
   - `https://farmer.refixer.in/mr/download` (APK download & install guide)
   - `https://farmer.refixer.in/.well-known/assetlinks.json` (Android App Links verification JSON)
   - `https://farmer.refixer.in/api/v1/health`
3. Log in to Super Admin (`https://farmer.refixer.in/admin` or `/analytics` & `/announcements`) to confirm the new charts and announcement create/edit/publish + optional FCM push workflow.
4. Install `cropdoctor-ai-v0.9.0-rc1.apk` on a physical Android device to verify the Platform Announcements section on the Dashboard and App Links behavior.
