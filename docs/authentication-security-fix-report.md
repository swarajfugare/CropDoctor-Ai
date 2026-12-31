# CropDoctor AI — Authentication & Email Verification Security Fix Report

## 1. Executive Summary
Completed end-to-end enforcement of mandatory Supabase email verification across **Fastify backend JWT verification**, **Android login**, **Android app startup / session restoration**, **Android OTP verification**, and **Hostinger SMTP (`update@refixer.in`)**.

## 2. Original Bugs & Root Causes
1. **Unverified Account Access (Critical — Fixed):**
   - `services/api-node/src/middleware/auth.ts` accepted any valid Supabase JWT without checking `user_metadata.email_verified` or `/auth/v1/user` `email_confirmed_at`.
   - `SupabaseAuthRepository.signIn()` and `restoreSession()` in `apps/android` did not check `email_confirmed_at` on the returned/restored user, and `AuthViewModel` exposed `initialSession` before `restoreSession()` completed.
2. **Duplicate Account Creation (High — Fixed):**
   - Supabase `POST /auth/v1/signup` returns HTTP `200` with `identities: []` for existing verified emails. Added concrete `SupabaseIdentityDto` deserialization and rejected empty `identities` with inline Login/Forgot Password actions.
3. **Strict 6-Digit OTP Input (Medium — Fixed):**
   - Tightened `Validators.isValidOtp` to exact 6 numeric digits and replaced the single field with a 6-box numeric OTP UI (`[ 1 ] [ 2 ] [ 3 ] [ 4 ] [ 5 ] [ 6 ]`).
4. **Cross-Account Local Cache & Token Isolation (Medium — Fixed):**
   - Cleared synced `local_diary`, `local_expenses`, and `local_follow_ups` rows and deactivated the FCM device token on logout.

## 3. Backend Security Changes (`services/api-node/src/middleware/auth.ts`)
- HS256 JWT verification rejects `payload.user_metadata.email_verified === false` with HTTP `403 ForbiddenError("Your email is not verified yet.")`.
- Remote `/auth/v1/user` verification rejects missing `email_confirmed_at` with HTTP `403 ForbiddenError("Your email is not verified yet.")`.
- `PUT /api/v1/profile` idempotently initializes `public.profiles` under RLS only after an authenticated verified session is established.

## 4. Android Security Changes (`apps/android`)
- `SupabaseUserDto` includes `@SerializedName("email_confirmed_at") val emailConfirmedAt: String? = null` and `SupabaseAuthApi` includes `GET auth/v1/user`.
- `signIn()` and `verifySignupOtp()` refuse to persist a session if `emailConfirmedAt` is null/blank.
- `AuthViewModel` starts with `session = null` and `isCheckingSession = true` when a saved session exists, running `restoreSession()` (which calls `GET auth/v1/user` when online and clears unverified/invalid sessions) before allowing navigation to the Home Dashboard.
- Unverified login attempts redirect directly to `VerifyEmailOtpScreen` with Resend OTP support.

## 5. Automated Test & Build Results
- **`services/api-node`:** `npm run typecheck`, `npm test` (**19/19 test files, 71/71 tests passed**, including `test/emailVerificationGuard.test.ts` and `test/profileUpsert.test.ts`), and `npm run build` passed.
- **`apps/android`:** `./gradlew testDebugUnitTest lintDebug assembleDebug assembleRelease` passed.
- **Signed Release APK & Hostinger Staging:** `sync-release-apk.mjs` and `prepare-hostinger-output.mjs` succeeded.

## 6. Manual Actions Still Required
1. **Supabase Dashboard → Authentication → Email Templates → Confirm signup:** Ensure `{{ .Token }}` replaces `{{ .ConfirmationURL }}` so Supabase emails a 6-digit numeric OTP rather than only a confirmation link.
2. **Hostinger Environment Variables:** Ensure `SMTP_HOST=smtp.hostinger.com`, `SMTP_PORT=465`, `SMTP_USERNAME=update@refixer.in`, `SMTP_PASSWORD`, `SMTP_USE_TLS=true`, `SMTP_FROM_EMAIL=CropDoctor AI <update@refixer.in>`, `CONTACT_ADMIN_EMAIL=update@refixer.in`, `FCM_PROJECT_ID`, and `FCM_SERVICE_ACCOUNT_JSON` are saved in Hostinger hPanel.
