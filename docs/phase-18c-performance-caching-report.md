# Phase 18C — Smart Caching, Session Verification Optimization & Android Skeleton Loading Report

## 1. Initial Performance Audit

| Component | Current Behaviour | Problem | Proposed Fix | Expected Impact |
| :--- | :--- | :--- | :--- | :--- |
| **Admin Session (`AdminShell`)** | `AdminShell` mounted per-page and called `fetchAdminMe()` on every mount with `checking = true` | `"Verifying Super Admin session…"` full-screen flash on every route navigation & reload | Shared `AdminAuthProvider` in `layout.tsx` + token-scoped `sessionStorage` hint + deduplicated background verification | Zero verification flash across Admin route transitions; instant shell render on reload |
| **Admin Data Fetching** | Raw `useEffect` + `fetch` per page (`analytics`, `farmers`, etc.) | Repeated identical API calls on tab switches; no mutation invalidation | `adminQueryCache.ts` (`staleTime` 45s, `gcTime` 10m, in-flight deduplication) + `useAdminQuery` + automatic `invalidateAdminQueries()` in `adminMutate()` + `AdminSkeletons` | Eliminates duplicate concurrent calls; instant back/tab navigation |
| **Android Session Startup (`AuthViewModel` & `AuthRepository`)** | Always started with `isCheckingSession = true` and launched async `restoreSession()`; any refresh `Throwable` wiped offline session | Brief `SplashScreen` stall even with valid non-expired token; offline refresh failure logged farmers out | Start with `isCheckingSession = false` when stored session is valid & non-expired; only clear session on HTTP rejection, preserving `IOException` offline sessions | Instant cold/warm start to Dashboard when session is valid; offline resilience |
| **Android Profile & Polling** | `RemoteProfileRepository.getProfile()` made 2 sequential calls (`getAuthMe()` + `getProfile()`) with 0 cache; `AppNavigation` polled `/health` every 15s | Repeated profile fetches and 4x/min `/health` polling even when offline | User-scoped `UserScopedCache` (`5 min` TTL, deduplication, stale fallback, cleared on logout); health poll reduced to 60s & skipped when offline | 50%+ fewer `/auth/me` & `/profile` calls; 75% fewer `/health` polls |
| **Android Loading UX** | `LoadingStateView` centered `CircularProgressIndicator` on Dashboard, Farms, Scans, Reports, Profile | Generic full-screen spinner instead of layout-matched placeholders | Reusable `Skeletons.kt` (`SkeletonBox`, `SkeletonText`, `SkeletonCircle`, `SkeletonCard`, `SkeletonListItem`, `DashboardSkeleton`, `FarmListSkeleton`, `ScanReportSkeleton`, `ProfileSkeleton`) | Layout-matched shimmer/pulse with reduced-motion accessibility; cached data stays visible |
| **Public Website (`apps/web`)** | `fetch(..., { next: { revalidate: 60 } })`, no `[lang]/loading.tsx` | Revalidated public diseases/blogs/advisories every 60s | Increased `revalidate` to `600` (10 min) + added `[lang]/loading.tsx` skeleton | ~10x fewer SSR/ISR origin fetches for public content |
| **Fastify API (`services/api-node`)** | Public GET routes lacked `Cache-Control`; private routes lacked explicit `private, no-store` | Suboptimal browser/CDN caching on public knowledge; implicit caching defaults on private APIs | `Cache-Control: public, max-age=300, stale-while-revalidate=600` on public GETs; `Cache-Control: private, no-store` on all other `/api/v1/*` routes | Safe public edge/browser caching with zero private data leakage |

---

## 2. Caching Architecture & Policies

- **Public Website (`apps/web`):** ISR/fetch revalidation set to `600s` (10 minutes) in `apps/web/src/lib/publicApi.ts` for published diseases, blogs, and advisories; `[lang]/loading.tsx` provides a non-shifting skeleton boundary.
- **Fastify API (`services/api-node`):**
  - Public GET endpoints (`/api/v1/public/diseases*`, `/api/v1/public/blogs*`): `Cache-Control: public, max-age=300, stale-while-revalidate=600`.
  - All other `/api/v1/*` routes (farmer, scan, report, intelligence, admin, contact POST): `Cache-Control: private, no-store` enforced in `onSend` hook in `services/api-node/src/app.ts`.
- **Admin Panel (`apps/admin`):** `adminQueryCache.ts` + `useAdminQuery.ts` with `45s` `staleTimeMs`, `10m` `gcTimeMs`, and in-flight request deduplication (`inflightRequests` map).
- **Android (`apps/android`):** `UserScopedCache.kt` (`Mutex`-protected in-memory cache with `5m` profile TTL, in-flight `CompletableDeferred` deduplication, and stale fallback on transient non-401 network errors).

---

## 3. Cache Invalidation & Security

- **Admin Panel:**
  - Every successful `adminMutate()` (`POST`, `PUT`, `PATCH`, `DELETE`) calls `invalidateAdminQueries()`.
  - Every `401`/`403` response and `Sign Out` action calls `clearAdminQueryCache()` and clears `sessionStorage` token + `AdminMe` hint.
  - Failed responses are never cached.
  - Server-side `require_super_admin` (`GET /api/v1/admin/me` and every `/api/v1/admin/*` route) remains mandatory; the `sessionStorage` hint only avoids a blocking UI flash during background re-verification.
- **Android App:**
  - Every `UserScopedCache` key is prefixed by `userId` (`"$userId::$key"`).
  - `AuthRepository.logout()` and `AuthRepository.handleSessionExpired()` invoke `userCache.clearAll()`, preventing any cross-account data exposure.
  - `401` unauthorized errors never fall back to stale cache (`!fetched.isUnauthorized`).
  - `RemoteProfileRepository.updateProfile()` immediately writes the updated `FarmerProfile` into `UserScopedCache`.

---

## 4. Admin & Android Session Verification Root Causes

- **Admin Root Cause:** `AdminShell` was a per-page component with local `useState(checking = true)` calling `fetchAdminMe()` on every mount. Moving session state into `AdminAuthProvider` in `apps/admin/src/app/layout.tsx` keeps verified state alive across all 19 Admin routes and uses a token-suffix-matched `sessionStorage` hint on full reload while re-verifying `/api/v1/admin/me` in the background.
- **Android Root Cause:** `AuthViewModel` initialized with `isCheckingSession = true` and unconditionally launched `restoreSession()` on startup even when `SessionPreferences` already held a valid non-expired `UserSession`. Now `AuthViewModel` enters the authenticated graph immediately when a valid non-expired session is present, and `restoreSession()` preserves offline sessions on `IOException`.

---

## 5. Android Skeleton Components Implemented

Created in `apps/android/app/src/main/java/com/cropdoctor/ai/core/design/Skeletons.kt`:
- Primitives: `SkeletonBox`, `SkeletonText`, `SkeletonCircle`, `SkeletonCard`, `SkeletonListItem`, `rememberSkeletonAlpha()` (respects `Settings.Global.ANIMATOR_DURATION_SCALE == 0f` reduced motion).
- Screen skeletons: `DashboardSkeleton`, `FarmListSkeleton`, `ScanReportSkeleton`, `ProfileSkeleton`.
- Integrated into `DashboardScreen.kt`, `FarmScreens.kt`, `ScanScreens.kt`, `Phase5Screens.kt`, and `ProfileScreen.kt` (shown only when `isLoading && data.isEmpty()`, never hiding cached content).

---

## 6. Before / After Measurements

| Metric | Before | After | Measurement Method |
| :--- | :--- | :--- | :--- |
| **Admin route-to-route `GET /admin/me` calls** | 1 per page navigation | 0 across in-app navigations (shared `AdminAuthProvider`) | Code inspection of `AdminShell.tsx` & `AdminAuthProvider.tsx` |
| **Concurrent duplicate Admin/Android queries** | 1 HTTP call per caller | 1 shared HTTP call (`inflight` deduplication) | Verified in `cachingPerformance.test.ts` & `UserScopedCacheTest.kt` (`calls == 1`) |
| **Public Website origin revalidation** | Every `60s` | Every `600s` (`10m`) | Verified in `apps/web` `next build` route output (`Revalidate: 10m`) |
| **Android `/api/v1/health` background polling** | Every `15s` (even offline) | Every `60s` (online-only) | Code inspection of `AppNavigation.kt` |
| **Public API `Cache-Control`** | None | `public, max-age=300, stale-while-revalidate=600` | Verified in `cachingPerformance.test.ts` |
| **Private API `Cache-Control`** | None | `private, no-store` | Verified in `cachingPerformance.test.ts` |
| **Device cold-start timing (ms)** | Not measured | Not measured | No physical Android device/emulator attached in this environment |

---

## 7. Test Results

- **`apps/admin` (`npm run typecheck && npm run build`):** `tsc --noEmit` and `next build` (`19/19` routes) **PASSED**.
- **`apps/web` (`npm run typecheck && npm run build`):** `tsc --noEmit` and `next build` (`36/36` pages, `10m` revalidate) **PASSED**.
- **`services/api-node` (`npm run typecheck && npm run lint && npm test`):** `tsc --noEmit`, `eslint`, and `12/12` test files (`55/55` tests, including `cachingPerformance.test.ts`) **PASSED**.
- **`apps/android` (`./gradlew testDebugUnitTest lintDebug assembleDebug`):** `33/33` unit tests (including `UserScopedCacheTest`), `lintDebug`, and `assembleDebug` **PASSED**.

---

## 8. Remaining Limitations

- Physical Android device / emulator cold-start and frame-timing profiling (`Macrobenchmark` / `Perfetto`) was not run in this environment.
- Live authenticated browser visual QA of `AdminSkeletons` and `AdminAuthProvider` on `https://farmer.refixer.in` requires interactive Super Admin sign-in after Hostinger finishes deploying `origin/main`.
