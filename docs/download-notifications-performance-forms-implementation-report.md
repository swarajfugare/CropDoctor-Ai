# CropDoctor AI — APK Download, Push Notifications, Admin Performance & Form UX Report

## 1. Latest Production APK Download System
- **Release Sync Script:** `scripts/sync-release-apk.mjs` copies the signed `apps/android/app/build/outputs/apk/release/app-release.apk` to `apps/web/public/downloads/cropdoctor-ai-latest.apk` and generates `apps/web/public/downloads/release-metadata.json`.
- **Verified Artifact Metadata:**
  - `application_id`: `com.cropdoctor.ai`
  - `version_name`: `0.9.0-rc1` (`version_code`: `1`)
  - `size_bytes`: `3527111` (3.36 MiB / 3.53 MB)
  - `sha256`: `d2a6857d170d93505cca8f9f33b9f1664e0f8ee61cd60fa7f23589b8287d5126`
- **Backend Download Endpoints (`services/api-node/src/routes/public.ts`):**
  - `GET /api/v1/public/app-release` — returns release metadata and `download_count`.
  - `GET /download/cropdoctor-ai-latest.apk` (and `HEAD`) — streams the signed APK with `Content-Type: application/vnd.android.package-archive`, `Content-Disposition: attachment`, `X-Content-Type-Options: nosniff`, and download tracking.
- **Public Website (`apps/web`):**
  - Updated `apps/web/src/app/[lang]/download/page.tsx`, `apps/web/src/app/[lang]/page.tsx`, and `apps/web/src/lib/i18n.ts` (Marathi, Hindi, English) to display real version, size, Android API 24+ compatibility, SHA-256 checksum, and direct `/download/cropdoctor-ai-latest.apk` download buttons.
- **Hostinger Packaging:** `.gitignore` includes `!apps/web/public/downloads/cropdoctor-ai-latest.apk` and `scripts/prepare-hostinger-output.mjs` stages `apps/web/public/downloads/` into `hostinger-output/apps/web/public/downloads/`.

## 2. Real Push Notification Architecture (FCM)
- **Database Migration (`database/migrations/0010_push_notifications.sql`):**
  - Applied to live Supabase: `device_registrations`, `notification_preferences`, `notifications`, and `notification_deliveries` with RLS policies and `authenticated` / `service_role` grants.
- **Backend (`services/api-node`):**
  - `src/services/fcmService.ts`: Implements FCM HTTP v1 API using Google OAuth2 RS256 JWT assertion when `FCM_PROJECT_ID` and `GOOGLE_APPLICATION_CREDENTIALS` (or `FCM_SERVICE_ACCOUNT_JSON`) are configured.
  - `src/repositories/notificationRepo.ts` & `src/routes/notifications.ts`:
    - Farmer endpoints: `POST /api/v1/notifications/device-token`, `DELETE /api/v1/notifications/device-token`, `GET /api/v1/notifications/preferences`, `PUT /api/v1/notifications/preferences`.
    - Super Admin endpoints: `GET /api/v1/admin/notifications/status`, `GET /api/v1/admin/notifications`, `POST /api/v1/admin/notifications` (supports `all`, `language`, `district`, `crop`, `user_ids` targeting, respects user preferences, logs deliveries and audit logs).
- **Super Admin UI (`apps/admin/src/app/notifications/page.tsx`):**
  - Added `/notifications` to `AdminShell.tsx`, `adminRoutes.ts`, and `nextBridge.ts` (`ADMIN_PREFIXES`).
  - Displays FCM configuration status banner, KPI cards, notification composer, live mobile preview, confirmation dialog, and delivery history.
- **Android App (`apps/android`):**
  - Added `CropDoctorNotificationHelper.kt` creating 4 notification channels (`advisories`, `scan_updates`, `weather_alerts`, `announcements`) on startup in `CropDoctorApp.kt`.
  - Added `POST_NOTIFICATIONS` runtime permission request in `MainActivity.kt` for Android 13+ (API 33+).
  - Added Retrofit notification registration & preferences endpoints in `ApiServices.kt` and DTOs in `Models.kt`.
- **Honest FCM Configuration Status:**
  - `apps/android/app/google-services.json`, `FCM_PROJECT_ID`, and `GOOGLE_APPLICATION_CREDENTIALS` are not configured in the current environment (`FCM_PROJECT_ID` and `GOOGLE_APPLICATION_CREDENTIALS` are unset). When unconfigured, the server honestly records notifications as `failed` without claiming live device delivery.

## 3. Admin Panel Performance Optimization (`useAdminQuery`)
- Migrated all remaining 16 Admin data pages from raw `useEffect` fetching to cache-first `useAdminQuery` (`apps/admin/src/app/farmers`, `farmers/[id]`, `farms`, `farms/[id]`, `plots`, `crops`, `scans`, `scans/[id]`, `diseases`, `diseases/[id]`, `advisories`, `advisories/[id]`, `content`, `content/[id]`, `audit-logs`, `settings`) with `invalidateAdminQueries(...)` on mutations.

## 4. Land Area Decimal Support & Admin Form Standardization
- **Android (`apps/android`):**
  - Added `Validators.sanitizeDecimalInput` and `Validators.parseDecimalOrNull` in `Validators.kt` (normalizes commas, allows decimal input such as `2.5` acres).
  - Updated `AddEditFarmDialog` and `AddEditPlotDialog` in `FarmScreens.kt` with `KeyboardType.Decimal`, decimal sanitization, placeholder `e.g., 2.5`, and inline error feedback.
  - Updated `FarmViewModel.savePlot` to validate that total plot area does not exceed farm area when units match.
- **Admin Forms (`apps/admin`):**
  - Added standardized form design classes (`.form-grid`, `.field`, `.field-label`, `.field-required`, `.field-hint`, `.field-error`, `.form-actions`, `.badge-green`, `.badge-amber`, `.badge-red`) in `globals.css` and applied them across `DiseaseForm.tsx`, `AdvisoryForm.tsx`, `BlogForm.tsx`, and `notifications/page.tsx`.

## 5. Verification Summary
- `services/api-node`: `npm run typecheck`, `npm test` (17 test files, 69/69 tests passed), `npm run build` passed.
- `apps/web`: `npm run typecheck` and `npm run build` passed (36 routes).
- `apps/admin`: `npm run typecheck` and `npm run build` passed (22 routes).
- `apps/android`: `./gradlew testDebugUnitTest assembleDebug assembleRelease` passed.
- `hostinger-output`: `node scripts/prepare-hostinger-output.mjs` staged `apps/web/public/downloads/cropdoctor-ai-latest.apk` and `release-metadata.json`.
