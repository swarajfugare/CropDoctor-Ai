# CropDoctor AI — Critical Android OTP & Farmer Profile Initialization Fix Report

## 1. Root Causes Discovered
1. **Android OTP Bypass (Critical):**
   - Accounts created through the website (`POST /api/v1/web/auth/signup`) are created with `email_confirm: true` so website users do not need OTP.
   - Because Android's `signIn()` and `restoreSession()` only checked `email_confirmed_at` (and the backend checked `email_verified`), a website-created account could log in to Android without completing Android OTP verification.
2. **Farmer Profile Initialization Failure (High):**
   - `RemoteProfileRepository.getProfile()` returned a 404 error (`"Farmer profile not initialized on server yet. Ask admin or complete setup."`) whenever `me.profileExists == false`, and `ProfileScreen.kt` disabled the Edit Profile button (`enabled = uiState.profile != null`), trapping the user with no way to complete their profile.

## 2. Independent Android Verification Architecture
- **Database Migration (`database/migrations/0011_android_verification.sql` — applied to live Supabase):**
  - Added `android_verified BOOLEAN NOT NULL DEFAULT FALSE`, `android_verified_at TIMESTAMPTZ`, and `android_verification_method TEXT` to `public.profiles`.
  - Backfilled existing verified Android users (`signup_channel <> 'web'`).
  - Added trigger `trg_profiles_prevent_android_verification_spoofing` so `authenticated` PostgREST clients cannot spoof `android_verified = TRUE`.
- **Backend (`services/api-node`):**
  - `src/routes/auth.ts`: Added `POST /api/v1/auth/android/send-otp` (supports both unconfirmed Android accounts via `resend({ type: "signup" })` and website-confirmed accounts via `signInWithOtp({ shouldCreateUser: false })`) and `POST /api/v1/auth/android/verify-otp` (verifies `signup` or `email` OTP, calls `profileRepo.markAndroidVerified(...)`, and returns session + profile).
  - `src/app.ts`: Added `preHandler` guard requiring `profile.android_verified === true` on all protected farmer routes whenever `X-CropDoctor-Client: android` is sent (`403 ANDROID_OTP_REQUIRED` otherwise), while keeping Website access password-only.
- **Android (`apps/android`):**
  - `AuthInterceptor` (`Network.kt`) attaches `X-CropDoctor-Client: android`.
  - `SupabaseAuthRepository` (`AuthRepository.kt`) verifies `checkAndroidVerified(token)` during `signIn()` and `restoreSession()`, automatically triggers `sendAndroidOtp` and routes unverified/website-only users to `VerifyEmailOtpScreen`, and verifies OTP via `POST /api/v1/auth/android/verify-otp`.
  - `RemoteProfileRepository.getProfile()` (`ProfileRepository.kt`) automatically initializes a missing profile via `PUT /api/v1/profile` using `auth/me` metadata, and `ProfileScreen.kt` always enables profile completion (`Complete Your Farmer Profile` when phone/district/state is missing).

## 3. Verification Results
- **`services/api-node`:** `npm run typecheck`, `npm test` (**21/21 test files, 73/73 tests passed**, including `test/androidVerificationGuard.test.ts` and `test/webAuth.test.ts`), `npm run build` passed.
- **`apps/android`:** `./gradlew testDebugUnitTest lintDebug assembleDebug assembleRelease` passed.
- **Signed Release APK:** Synced to `apps/web/public/downloads/cropdoctor-ai-latest.apk` and staged into `hostinger-output/`.

## 4. Manual Actions Still Required
- Ensure **Supabase Dashboard → Authentication → Email Templates → Confirm signup** and **Magic Link** both include `{{ .Token }}` so both new Android signups (`type: "signup"`) and website-created accounts logging into Android (`signInWithOtp`) receive a 6-digit numeric OTP in email.
