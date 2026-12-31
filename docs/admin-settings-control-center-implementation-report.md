# CropDoctor AI — Super Admin Settings Control Center Implementation Report

**Date:** 2026-12-31  
**Branch:** `main`  
**Production:** `https://farmer.refixer.in`

---

## 1. Existing Settings Audit
Before this overhaul, `apps/admin/src/app/settings/page.tsx` only contained Super Admin profile/password forms, basic AI diagnostics, and the APK release upload card. There was no centralized `platform_settings` table, no settings repository/service, no settings audit history, and no runtime controls for website visibility, farmer limits, localization, notifications, or maintenance mode.

## 2. Database Changes
- Added [0012_platform_settings.sql](file:///Users/swarajfugare/Downloads/CropDoctor-Ai/database/migrations/0012_platform_settings.sql):
  - `public.platform_settings` (`category`, `key`, `value` JSONB, `updated_by`, `updated_at`, composite PK `(category, key)`).
  - `public.platform_settings_history` (`id`, `category`, `key`, `previous_value`, `new_value`, `admin_id`, `admin_email`, `action`, `result`, `created_at`).
  - Row-Level Security (`ENABLE ROW LEVEL SECURITY`) restricted to active `super_admin` profiles via `profiles.role = 'super_admin' AND profiles.is_active = true`.
  - **Graceful Fallback:** `SettingsRepository` uses Supabase `platform_settings` when present and automatically falls back to atomic local JSON persistence (`data/settings/platform-settings.json` and `platform-settings-history.json`) if `0012_platform_settings.sql` has not yet been applied in Supabase, reporting `storage_backend: "supabase" | "local_fallback"`.

## 3. Backend Implementation
- **Schemas & Allowlist:** [services/api-node/src/schemas/settings.ts](file:///Users/swarajfugare/Downloads/CropDoctor-Ai/services/api-node/src/schemas/settings.ts) defines strict Zod validation, defaults, URL (`https://`) checks, numeric bounds, and XSS/HTML rejection (`<script`, `javascript:`, `onerror=`, etc.) across 13 configurable categories (`general`, `website`, `android`, `farmers`, `security`, `notifications`, `ai`, `content`, `localization`, `email`, `analytics`, `maintenance`, `integrations`).
- **Repository & Service:** [settingsRepo.ts](file:///Users/swarajfugare/Downloads/CropDoctor-Ai/services/api-node/src/repositories/settingsRepo.ts) and [settingsService.ts](file:///Users/swarajfugare/Downloads/CropDoctor-Ai/services/api-node/src/services/settingsService.ts) (30s TTL cache invalidated on writes/resets).
- **Admin Settings API ([routes/settings.ts](file:///Users/swarajfugare/Downloads/CropDoctor-Ai/services/api-node/src/routes/settings.ts)):**
  - `GET /api/v1/admin/settings`
  - `GET /api/v1/admin/settings/:category`
  - `PUT /api/v1/admin/settings/:category`
  - `POST /api/v1/admin/settings/:category/reset`
  - `POST /api/v1/admin/settings/:category/reset-key`
  - `GET /api/v1/admin/settings/history`
  - `GET /api/v1/admin/settings/system-status`
  - `POST /api/v1/admin/settings/test-email`
- **Public Runtime Config ([routes/public.ts](file:///Users/swarajfugare/Downloads/CropDoctor-Ai/services/api-node/src/routes/public.ts)):**
  - `GET /api/v1/public/config` returns non-secret `general`, `website`, `android`, `localization`, `content`, and `maintenance` settings.

## 4. Runtime Enforcement Connected to Settings
- **Registration (`routes/webAuth.ts`):** `farmers.allow_new_registration` and `general.public_registration_enabled` block new signups with HTTP `403` when disabled.
- **Farm Creation Limit (`routes/farms.ts`):** `farmers.max_farms_per_farmer` is enforced before creating a farm (`422` when limit reached).
- **AI Scanning Gate (`routes/scans.ts`):** `ai.ai_scanning_enabled` / `android.ai_scanner_enabled` returns HTTP `503` when paused.
- **Maintenance Mode (`app.ts`):** When `maintenance.api_maintenance_mode` or `maintenance.maintenance_mode` is enabled, non-admin write requests return HTTP `503` while `/api/v1/admin/*`, `/api/v1/health`, `/api/v1/public/*`, `/api/v1/auth/*`, and `/api/v1/web/auth/*` remain accessible so Super Admin is never locked out.

## 5. UI Redesign (`apps/admin`)
- [apps/admin/src/app/settings/page.tsx](file:///Users/swarajfugare/Downloads/CropDoctor-Ai/apps/admin/src/app/settings/page.tsx), [settingsCatalog.ts](file:///Users/swarajfugare/Downloads/CropDoctor-Ai/apps/admin/src/lib/settingsCatalog.ts), and [SettingsField.tsx](file:///Users/swarajfugare/Downloads/CropDoctor-Ai/apps/admin/src/components/SettingsField.tsx):
  - Top header with search across all categories/fields, storage backend badge, last-updated timestamp, unsaved-changes indicator, **Discard**, **Reset Category**, and **Save Changes** buttons.
  - Responsive left navigation covering all 17 sections (13 configurable categories + Database & Storage, Audit & Settings History, Backup & Recovery, Admin Profile & Password).
  - Confirmation dialogs before enabling Maintenance Mode or resetting a category to defaults.
  - Integrated live panels for **Android APK Upload**, **AI Provider Diagnostics**, **FCM Status**, **SMTP Email Test**, **Database/Storage Telemetry**, **Filterable Settings History**, and **Settings JSON Export**.

## 6. Security & Secret Handling
- All `/api/v1/admin/settings*` endpoints enforce `requireSuperAdmin` (`401` unauthenticated, `403` non-admin).
- No Gemini API keys, SMTP passwords, Firebase service-account JSON, or Supabase service-role keys are stored in `platform_settings` or returned to the browser.
- Website email/password signup without mandatory OTP and Android authentication policies remain preserved.

## 7. Tests & Builds Executed
- `services/api-node`: `npm run typecheck && npm test && npm run build` — **22 test files, 76/76 tests passed** (including [tests/settings.test.ts](file:///Users/swarajfugare/Downloads/CropDoctor-Ai/services/api-node/tests/settings.test.ts) covering auth, XSS rejection, range validation, persistence, reset, history, and runtime enforcement).
- `apps/admin`: `npm run typecheck && npm run build` — **Passed** (22/22 routes).
- `apps/web`: `npm run typecheck && npm run build` — **Passed** (48/48 routes).

## 8. Owner Manual Steps
1. Optional (recommended for multi-restart PostgreSQL persistence): Run [0012_platform_settings.sql](file:///Users/swarajfugare/Downloads/CropDoctor-Ai/database/migrations/0012_platform_settings.sql) in the Supabase SQL Editor. Until then, the API persists settings and history safely using `local_fallback`.
2. Wait ~1–2 minutes after `git push origin main` for Hostinger auto-deployment, then open `https://farmer.refixer.in/settings` as Super Admin.
