# CropDoctor AI — Mandatory Email OTP + Required Mobile Number Implementation Report

## 1. Previous Authentication Architecture
- **Android (`apps/android`):** `SupabaseAuthRepository` called Supabase `/auth/v1/signup` (`email`, `password`, `data: { full_name }`), stored `confirmationPendingEmail` in `AuthUiState`, and showed a "Resend confirmation email" button expecting the farmer to click a confirmation link before logging in.
- **Gap:** Mobile number was not collected during signup, no manual numeric Email OTP verification screen (`POST /auth/v1/verify`) existed, and `PUT /api/v1/profile` threw `404 NotFoundError` if `public.profiles` had not been initialized yet (no `auth.users` trigger creates profiles automatically).

## 2. Selected Supabase Auth & OTP Method
- **Live `/auth/v1/settings` Verification:** Confirmed `external.email = true`, `disable_signup = false`, `mailer_autoconfirm = false`, `external.phone = false`.
- **Flow Used:** Password + Email OTP signup using Supabase's native `POST /auth/v1/signup` -> `POST /auth/v1/verify` (`type: "signup"`, `email`, `token`) -> `POST /auth/v1/resend` (`type: "signup"`, `email`).
- **No Mobile OTP / SMS:** Mobile number is mandatory and saved to `public.profiles.phone`, without SMS OTP or fake `mobile_verified` status.

## 3. Complete Signup, OTP & Profile Flow
1. **Signup Screen (`RegisterScreen` in `apps/android/.../AuthScreens.kt`):**
   - Collects **Full Name \***, **Email Address \***, **Mobile Number \*** (with `+91` prefix), **Password \***, and **Confirm Password \***.
   - Validates all fields via `Validators` (`isValidEmail`, `isValidMobileNumber`, `normalizeMobileNumber` normalizing Indian 10-digit numbers to `+91XXXXXXXXXX`, `isValidPassword`).
   - Calls `SupabaseAuthRepository.register(...)`, which does **not** create an authenticated session before email verification and persists `PendingSignup` encrypted in `SessionPreferences`.
2. **Email OTP Verification Screen (`VerifyEmailOtpScreen` in `apps/android/.../AuthScreens.kt`):**
   - Automatically shown whenever `confirmationPendingEmail != null` (including after app restart if `PendingSignup` exists, or when an unverified account attempts login).
   - Numeric keyboard (`KeyboardType.Number`), auto-focus, paste support (6–8 digits), loading indicator, 60-second resend countdown (`resendCountdownSeconds`), and "Change email / Back to signup" (`cancelPendingVerification()`).
3. **Profile Completion (`services/api-node/src/routes/profile.ts` & `profileRepo.ts`):**
   - Updated `PUT /api/v1/profile` to call `profileRepo.upsertForNewUser(...)` when `!existing`, idempotently creating the `public.profiles` row (`role: "farmer"`, `is_active: true`) under the farmer's own RLS-scoped JWT (`profiles_insert_self_as_farmer`).
   - After `verifySignupOtp` succeeds, `SupabaseAuthRepository` invokes `onCompleteProfile(fullName, phone, preferredLanguage)` and clears `PendingSignup`, then navigates to the Home Dashboard.

## 4. Localization
- Added localized strings in `values/strings.xml`, `values-hi/strings.xml`, and `values-mr/strings.xml` (`create_account`, `mobile_number_required`, `mobile_number_hint`, `verify_email_title`, `verify_email_subtitle`, `otp_code_label`, `verify_otp_cta`, `resend_otp_cta`, `resend_otp_countdown`, `change_email_back`).

## 5. Verification Results
- **`services/api-node`:** `npm run typecheck`, `npm test` (**18/18 test files, 70/70 tests passed**, including `test/profileUpsert.test.ts`), and `npm run build` passed.
- **`apps/android`:** `./gradlew testDebugUnitTest lintDebug assembleDebug assembleRelease` passed (including `AuthOtpValidationTest` and `AuthViewModelTest`).
- **Signed Release APK:** Synced to `apps/web/public/downloads/cropdoctor-ai-latest.apk` (`3846887` bytes, SHA-256 `1fc483919c343e6faf8cf048c2dbce116ccec763f665e18d20b16e31c4a3828c`) and staged into `hostinger-output/`.

## 6. Required Manual Supabase Dashboard Check
- In **Supabase Dashboard → Authentication → Email Templates → Confirm signup**, ensure the template includes `{{ .Token }}` (e.g., `Your CropDoctor AI verification code is: {{ .Token }}`) so Supabase emails the numeric OTP code for manual entry rather than only a confirmation hyperlink.
- Live email OTP delivery to an inbox was not executed from this automated session and should be verified end-to-end with a test email after confirming the Supabase `Confirm signup` template contains `{{ .Token }}`.
