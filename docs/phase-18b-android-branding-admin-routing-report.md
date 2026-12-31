# Phase 18B — Android Branding Completion & Super Admin Login Routing Bug Fix Report

## 1. Android Branding Updates

Completed official CropDoctor AI logo integration across the Android Compose application (`apps/android`) while preserving all Phase 18A launcher, adaptive, monochrome, and notification icon assets intact.

- **Splash Screen (`SplashScreen` in `AuthScreens.kt`):** Updated to display `R.drawable.cropdoctor_logo_dark` (`cropdoctor-logo-dark-512w.png`, light/white `"CropDoctor"` + bright green `"AI"` + leaf+cross mark) directly on the dark green gradient background, with `contentDescription = stringResource(R.string.app_name)` and `ContentScale.Fit`.
- **Welcome Screen (`WelcomeScreen` in `AuthScreens.kt`):** Updated to display `R.drawable.cropdoctor_logo_primary` (`cropdoctor-logo-primary-512w.png`, dark green `"CropDoctor"` + bright green `"AI"` + leaf+cross mark) on the light `BackgroundSoft` surface with `ContentScale.Fit`.
- **Login & Registration Screens (`AuthScaffold` in `AuthScreens.kt`):** Uses the compact `R.drawable.cropdoctor_brand_symbol` badge with accessible `contentDescription = stringResource(R.string.app_name)`.
- **Home Dashboard Header (`DashboardScreen` in `DashboardScreen.kt`):** Added a compact brand header strip at the top of the hero card pairing `R.drawable.cropdoctor_brand_symbol` inside a `#F7FAF7` circular badge with `"CropDoctor AI"` (`R.string.app_name`) alongside the online/sync `StatusPill`.
- **Profile / About Section (`ProfileScreen.kt`):** Added `R.drawable.cropdoctor_logo_primary` at the top of the Account, Privacy & App Version card alongside `BuildConfig.VERSION_NAME`.
- **Scope Note:** `Icons.Rounded.Eco` in `FarmScreens.kt` (lines 534, 565) and `StatTile` (`dashboard_active_crops`) represent crop items/metrics rather than brand placeholders and were intentionally preserved.

---

## 2. Existing Logo Assets Reused

Reused directly from `docs/branding/` without modifying `logo.webp`:
- `docs/branding/primary/cropdoctor-logo-primary-512w.png` → `apps/android/app/src/main/res/drawable-nodpi/cropdoctor_logo_primary.png`
- `docs/branding/dark/cropdoctor-logo-dark-512w.png` → `apps/android/app/src/main/res/drawable-nodpi/cropdoctor_logo_dark.png`
- `docs/branding/android/cropdoctor-splash-symbol-512.png` → `apps/android/app/src/main/res/drawable-nodpi/cropdoctor_brand_symbol.png` (from Phase 18A)
- All Phase 18A launcher (`mipmap-*`), adaptive/monochrome (`drawable-nodpi/ic_launcher_*`), and notification (`drawable-*/ic_notification_logo.png`) resources remain untouched.

---

## 3. Super Admin Login Routing Bug — Root Cause

### Exact Root Cause
1. In the single-server Hostinger architecture (`services/api-node/src/services/nextBridge.ts`), `/` (and `/mr`, `/hi`, `/en`, etc.) is routed to the **Public Website (`apps/web`)**, whereas the **Admin Panel (`apps/admin`)** is mounted only on explicit admin prefixes (`/login`, `/analytics`, `/farmers`, `/farms`, `/plots`, `/crops`, `/scans`, `/diseases`, `/advisories`, `/content`, `/audit-logs`, `/settings`, `/_next`).
2. However, `apps/admin/src/app/login/page.tsx` line 20 still executed `router.replace("/")` after `signInAsAdmin(...)` succeeded.
3. Additionally, `apps/admin/src/components/AdminShell.tsx` linked both the first sidebar item (`Dashboard`) and the breadcrumb root (`Dashboard`) to `href="/"`, and redirected unauthenticated users to `"/login"` without preserving `returnTo`.
4. As a result, a successful Super Admin login at `https://farmer.refixer.in/login` immediately redirected to `https://farmer.refixer.in/`, which `nextBridge.ts` served with the Public Website (`apps/web`) instead of the Admin Panel.

---

## 4. Routing Behavior Before and After

| Scenario | Before | After |
| :--- | :--- | :--- |
| **Super Admin signs in at `/login`** | Redirected to `/` (Public Website) | Redirects to `/analytics` (or validated internal `returnTo`) |
| **Already-authenticated Super Admin visits `/login`** | Stayed on login form | Verifies `GET /api/v1/admin/me` and redirects to `/analytics` (or safe `returnTo`) |
| **Unauthenticated visit to `/farmers` or `/scans`** | Redirected to `/login` (losing destination) | Clears token and redirects to `/login?returnTo=%2Ffarmers` |
| **Unsafe `returnTo` (`?returnTo=/`, `//evil.com`, `/mr`)** | Not handled | Rejected by `isAllowedAdminRoute()` allowlist; falls back to `/analytics` |
| **Sidebar / Breadcrumb "Dashboard" link** | `href="/"` (exited to Public Website) | `href="/analytics"` (`Dashboard & Analytics`) |
| **Public Website (`/`, `/mr`, `/hi`, `/en`)** | Served by `apps/web` | Unchanged — served by `apps/web` |

---

## 5. Exact Files Changed

### Android (`apps/android`)
- `apps/android/app/src/main/res/drawable-nodpi/cropdoctor_logo_primary.png` (new)
- `apps/android/app/src/main/res/drawable-nodpi/cropdoctor_logo_dark.png` (new)
- `apps/android/app/src/main/java/com/cropdoctor/ai/authentication/AuthScreens.kt`
- `apps/android/app/src/main/java/com/cropdoctor/ai/dashboard/DashboardScreen.kt`
- `apps/android/app/src/main/java/com/cropdoctor/ai/profile/ProfileScreen.kt`

### Admin Panel & Routing Tests (`apps/admin`, `services/api-node`)
- `apps/admin/src/lib/adminRoutes.ts` (new — `ADMIN_DASHBOARD_ROUTE`, `isAllowedAdminRoute`, `resolveSafeAdminRedirect`, `buildLoginRedirectUrl`)
- `apps/admin/src/app/login/page.tsx`
- `apps/admin/src/components/AdminShell.tsx`
- `services/api-node/tests/adminRouting.test.ts` (new)

---

## 6. Security Considerations

- **Server-Side Authorization Preserved:** `signInAsAdmin()` and `AdminShell` continue to verify Super Admin access via `GET /api/v1/admin/me` (`require_super_admin` backend check), rejecting ordinary farmers (`403`) and unauthenticated/expired sessions (`401`).
- **Open-Redirect Prevention:** `isAllowedAdminRoute()` strictly requires a single leading `/`, blocks `//`, `://`, `\`, whitespace/control characters, `/`, `/login`, `/admin`, and public language prefixes (`/mr`, `/hi`, `/en`), allowing only explicit internal Admin prefixes.
- **Session Storage & Logout:** Token remains in `window.sessionStorage` (cleared on `Sign Out`, `401`/`403`, or failed `/admin/me`).
- **No Secrets Exposed:** No credentials, tokens, or `key.properties`/keystore changes were made or committed.

---

## 7. Automated Test Results

- **`apps/admin` (`npm run typecheck && npm run build`):**
  - `tsc --noEmit`: **PASSED**
  - `next build` (`19/19` routes): **PASSED**
- **`services/api-node` (`npm test`):**
  - `11/11` test files, `51/51` tests **PASSED** (including `tests/adminRouting.test.ts` and `tests/admin.test.ts`)
- **`apps/android` (`./gradlew testDebugUnitTest lintDebug assembleDebug`):**
  - `testDebugUnitTest`: **PASSED**
  - `lintDebug`: **PASSED**
  - `assembleDebug`: **PASSED**

---

## 8. Production Verification & Remaining Limitations

- Live HTTP reachability checks on `https://farmer.refixer.in/`, `/mr`, `/en`, `/login`, `/analytics`, and `/api/v1/health` are executed after pushing to `origin/main`.
- **Authenticated Browser Limitation:** No Super Admin credentials were entered or stored in automated scripts; live interactive Super Admin sign-in on `https://farmer.refixer.in/login` should be confirmed manually in a browser by signing in and verifying the browser lands on `https://farmer.refixer.in/analytics`, survives refresh, navigates to `/farmers`, and signs out back to `/login`.
- **Android Limitation:** Android verification was performed via unit tests, Android Lint, and debug APK build; no physical-device/emulator screenshot run was executed in this phase.
