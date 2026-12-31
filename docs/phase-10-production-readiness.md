# Phase 10 — Final Integration, QA, and Production Readiness

**Production Domain:** `https://farmer.refixer.in`  
**Production API Base URL:** `https://farmer.refixer.in/api/v1`  
**Deployment Model:** Single Node.js process (`hostinger-output/server.js`) via GitHub `main` → Hostinger auto-deployment.

---

## 1. System Architecture
- **Android Farmer App (`apps/android`)**: Kotlin + Jetpack Compose (`com.cropdoctor.ai`, `versionCode = 1`, `versionName = "0.9.0-rc1"`), Room offline DB + WorkManager sync queue, Android Keystore-backed encrypted token storage, HTTPS-only `Release` build guard (`validateReleaseApiBaseUrl`), R8 minification and resource shrinking enabled.
- **Node.js Backend (`services/api-node`)**: Fastify 5 + TypeScript serving Farmer APIs, AI Screening via Gemini (`gemini-3.5-flash-lite`), Reports & Advisories, Public Website APIs, CSV exports, and all Super Admin APIs.
- **Super Admin Panel (`apps/admin`)**: Next.js 15 App Router served by the same Hostinger Node.js process (`hostinger-output/server.js`).
- **Public Website (`apps/web`)**: Next.js 15 multilingual (`mr` default, `hi`, `en`) public site with `sitemap.xml` and `robots.txt`.
- **Database & Storage (Supabase)**: PostgreSQL with Row-Level Security (RLS) enabled on all 14 `public.*` tables; private `crop-scans-private` storage bucket with signed URLs; `admin_audit_log` append-only trail.

---

## 2. Database & Migration Status
- `0001_initial_schema.sql` — Applied.
- `0002_rls_policies.sql` — Applied.
- `0003_storage_buckets.sql` — Applied.
- `0004_phase5_sync_idempotency.sql` & `0005_scan_review_columns_proposal.sql` — Not applied (preserved per project rules).
- `0006_public_content_anon_select.sql` — **Created in Phase 10 (Manual Apply Required in Supabase SQL Editor)**:
  - Grants `SELECT` on `public.disease_knowledge`, `public.advisory_content`, and `public.blog_posts` to `anon` so unauthenticated public website/API endpoints (`/api/v1/public/diseases`, `/api/v1/public/blogs`, `/api/v1/advisories`) stop returning `42501 insufficient_privilege`.
  - RLS remains active so `anon` only reads `is_published = true`, `review_status = 'approved'`, and `status = 'published'`.

---

## 3. Android Release & Play Store Checklist
- **Application ID:** `com.cropdoctor.ai`
- **Version:** `versionCode = 1`, `versionName = "0.9.0-rc1"`
- **Unsigned Release Build Verified:** `apps/android/app/build/outputs/apk/release/app-release-unsigned.apk` (`2.7M`), `apps/android/app/build/outputs/bundle/release/app-release.aab` (`5.5M`) built with `API_BASE_URL=https://farmer.refixer.in/api/v1`.
- **Release Signing (Manual Action Required):**
  1. Generate a private upload keystore (`keytool -genkey -v -keystore cropdoctor-release.jks ...`) stored securely outside Git.
  2. Configure `RELEASE_STORE_FILE`, `RELEASE_STORE_PASSWORD`, `RELEASE_KEY_ALIAS`, `RELEASE_KEY_PASSWORD` in `apps/android/local.properties` or CI environment variables.
  3. Re-run `API_BASE_URL=https://farmer.refixer.in/api/v1 ./gradlew bundleRelease` to produce a signed `.aab` for Google Play Internal Testing.
- **Play Store Listing Materials:**
  - **App Title:** `CropDoctor AI`
  - **Short Description (<=80 chars):** `AI crop leaf screening, farm diary, expense tracking & agronomy advisories.`
  - **Full Description:** Emphasizes that AI leaf screening provides preliminary visual guidance (not a replacement for certified agronomic diagnosis), plus offline-first farm/plot/crop management, expense & diary tracking, and English/Hindi/Marathi support.
  - **Required Assets:** 512x512 hi-res icon, 1024x500 feature graphic, minimum 2 phone screenshots (Dashboard, AI Scanner, Scan Result, My Farm, Reports).
  - **Privacy Policy URL:** Public website `/mr/privacy` (or `/en/privacy`).
  - **Data Safety Checklist:** Account info (name, phone, district/state), user-submitted crop leaf images (stored in private Supabase Storage), app diagnostics/sync metadata; encrypted in transit (HTTPS) and encrypted token storage on device.
  - **Content Rating:** Complete IARC questionnaire (no violent/adult content; utility/productivity).

---

## 4. Known Limitations
1. **Public Content `anon` Grant Pending:** Until `database/migrations/0006_public_content_anon_select.sql` is executed in Supabase SQL Editor, `/api/v1/public/diseases`, `/api/v1/public/blogs`, and `/api/v1/advisories` return HTTP `500` (`42501`).
2. **Release Signing Key:** No production `.jks` keystore is present in the workspace; release `.apk`/`.aab` are unsigned.
3. **AI Accuracy Framing:** `gemini-3.5-flash-lite` is live and reachable (`200 OK`), while the offline `MobileNetV3-Small` baseline (`services/ai`) has 98.71% PlantVillage held-out accuracy vs 32.75% PlantDoc field accuracy. All AI outputs remain preliminary screening subject to human review.
4. **Physical Device E2E:** Real-device camera/airplane-mode testing must be completed on a physical Android phone before Play Store promotion.
