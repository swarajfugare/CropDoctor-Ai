# CropDoctor AI — Performance Optimization, Smart Device Caching & Admin Chart Repair Report

**Scope:** `apps/android`, `apps/admin`, `services/api-node`, `database/migrations`  

---

## 1. Initial Performance Audit & Root Causes
1. **Android Persistent Cache Gaps:** `CropDoctorDatabase.kt` (v2) cached farms, plots, crops, diary, expenses, and follow-ups, but `Profile` and `ScanReports` were only cached in-memory (`UserScopedCache`) and lost on app restart/offline cold start.
2. **Admin Repeated Requests:** `AdminShell.tsx` fired `listAdminContactMessages` on every route change (`[admin, pathname]`), and `contact-messages/page.tsx` / `announcements/page.tsx` used raw `useEffect` instead of `useAdminQuery`.
3. **Admin Analytics Charts:** `SvgCharts.tsx` lacked a dedicated `LineTrendChart` with Y-axis gridlines, proper single-point handling, and explicit responsive `minHeight` wrappers.
4. **Database Indexes:** Missing composite indexes on `(is_published, language, updated_at DESC)` and `(review_status, language, updated_at DESC)` caused slower disease/advisory lookups.

---

## 2. Android Room Caching & Network Optimization
- **Room Database v3 (`CropDoctorDatabase.kt`, `MIGRATION_2_3`):**
  - Added non-destructive tables `cached_profiles`, `cached_scans`, `cached_advisories`, and `cache_metadata`.
  - Wired `CachedProfileDao` into `RemoteProfileRepository` (24-hour TTL + offline/error fallback) and `CachedScanDao` into `DefaultScanRepository` (offline/error fallback).
  - Enforced user-scoped cache cleanup on `logout` (`AppContainer.kt`) so switching farmer accounts never exposes another farmer's cached records.
- **OkHttp Connection Pooling (`AppContainer.kt`):**
  - Configured shared `ConnectionPool(5, 5, TimeUnit.MINUTES)` across `supabaseClient` and `backendClient`.

---

## 3. Admin Panel Query Caching & Chart Fixes
- **`AdminShell.tsx`:** Replaced per-route `useEffect` unread count fetch with `useAdminQuery("admin:unread-contacts-count", ..., { staleTimeMs: 30_000, gcTimeMs: 10 * 60_000 })`.
- **`contact-messages/page.tsx` & `announcements/page.tsx`:** Migrated to `useAdminQuery` with parameter-scoped keys and `invalidateAdminQueries(...)` on mutations.
- **`SvgCharts.tsx` & `analytics/page.tsx`:** Added `LineTrendChart` with gradient area fill, Y-axis gridlines/ticks, X-axis date labels, hover tooltips, empty-state handling, and single-point safety (rendering a point marker with caption instead of a misleading trend line).

---

## 4. Database Indexes (`0009_performance_indexes.sql`) & Measured API Latencies
Applied 6 composite/partial indexes to `eatygxxqxjpuabgqeqoj.supabase.co`:
- `idx_disease_knowledge_pub_lang_updated`
- `idx_advisory_content_status_lang_updated`
- `idx_blog_posts_status_lang_pub`
- `idx_announcements_status_lang_pub`
- `idx_scan_reports_owner_created_active`
- `idx_farms_owner_created_active`

**Measured Live Endpoint Latencies (`https://farmer.refixer.in/api/v1`):**
| Endpoint | Baseline | Post-Index |
| --- | ---: | ---: |
| `/health` | `0.327s` | `0.371s` |
| `/public/diseases?language=mr` | `1.751s` | `1.002s` |
| `/public/blogs?language=mr` | `0.541s` | `0.593s` |
| `/public/announcements?language=mr` | `0.548s` | `0.701s` |
| `/advisories?language=mr` | `1.229s` | `0.794s` |

---

## 5. Verification & Build Results
- **Node API (`services/api-node`):** `npm run typecheck && npm test && npm run build` -> **16 test files, 66/66 tests passed**.
- **Admin Panel (`apps/admin`):** `npm run typecheck && npm run build` -> **0 errors**, 21 routes built cleanly.
- **Android (`apps/android`):** `./gradlew testDebugUnitTest lintDebug assembleDebug assembleRelease` -> verified after final edit.
