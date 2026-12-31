# CropDoctor AI — Complete Security & Authentication Audit Report

## SECTION 1 — Executive Summary
A comprehensive security audit and repair was performed across `apps/android`, `services/api-node`, `apps/admin`, `apps/web`, and live Supabase PostgreSQL + Auth. Confirmed authentication, OTP, and local-cache isolation bugs were fixed and verified via automated tests and builds.

## SECTION 2 — Previously Reported Issues and Root Causes
1. **BUG 1 (Duplicate Account Creation):** Live testing of `POST /auth/v1/signup` with an existing verified user (`demo.farmer02@example.test`) proved Supabase returns HTTP `200` with `access_token` absent and `identities: []` at the top level. `SupabaseTokenResponse` in `Dtos.kt` ignored `identities`, causing `AuthRepository.register()` to treat duplicate signups as new pending signups.
2. **BUG 2 (Confirmation Link vs 6-Digit Email OTP):** Supabase Cloud's `Confirm signup` email template controls whether `{{ .ConfirmationURL }}` (link) or `{{ .Token }}` (6-digit numeric OTP) is emailed. This setting lives in the Supabase Dashboard and cannot be changed via `SUPABASE_ANON_KEY`.
3. **BUG 3 (OTP Input > 6 Digits):** `VerifyEmailOtpScreen` allowed `.take(8)` in a plain `OutlinedTextField`, and `Validators.isValidOtp` accepted `6..8` digits.
4. **BUG 4 (Cross-Account Local Cache Leakage & Logout Token Cleanup):** `DiaryDao`, `ExpenseDao`, and `FollowUpDao` synced Room records were not cleared on logout, and the FCM device token was not deactivated on logout.

## SECTION 3 — Duplicate Account Creation Bug (Found & Fixed)
- **Root Cause:** `SupabaseTokenResponse` lacked `identities` deserialization; emails were not lowercased consistently; `AuthViewModel` lacked an in-flight `isLoading` guard on `signIn`, `register`, `verifySignupOtp`, and `resendConfirmation`.
- **Fix:** Added `identities` to `SupabaseTokenResponse` & `SupabaseUserDto`; added `Validators.normalizeEmail(...)` (`trim().lowercase()`); when `identities != null && identities.isEmpty()`, `AuthRepository.register()` rejects signup with `"An account may already exist for this email. Please sign in or recover your account."` without creating `PendingSignup` or navigating to OTP.

## SECTION 4 — Supabase Confirmation-Link vs OTP Root Cause (Requires Manual Configuration)
- Verified live `GET /auth/v1/settings`: `external.email = true`, `disable_signup = false`, `mailer_autoconfirm = false`, `external.phone = false`.
- Android uses `POST /auth/v1/signup` -> `POST /auth/v1/verify` (`type: "signup"`) -> `POST /auth/v1/resend` (`type: "signup"`).

## SECTION 5 — Exact 6-Digit OTP Implementation (Found & Fixed)
- Tightened `Validators.isValidOtp` to `trimmed.length == 6 && trimmed.all { it.isDigit() }`.
- Replaced the 8-digit field in `VerifyEmailOtpScreen` (`AuthScreens.kt`) with a 6-box OTP UI (`[ 1 ] [ 2 ] [ 3 ] [ 4 ] [ 5 ] [ 6 ]`) backed by `BasicTextField` (`KeyboardType.Number`, `take(6)`, auto-focus, paste support, error border highlighting, and `otp.length == 6` submit guard).

## SECTION 6 & 7 — Security Issue Register (Critical / High / Medium / Low)
| ID | Severity | Module | Root Cause | Status |
|---|---|---|---|---|
| SEC-01 | High | `apps/android` Auth | Existing email signup returned `identities: []` and navigated to OTP screen | Found & Fixed |
| SEC-02 | High | Supabase Auth Template | `Confirm signup` template requires `{{ .Token }}` for 6-digit OTP emails | Requires manual configuration |
| SEC-03 | Medium | `apps/android` OTP UI | OTP input accepted up to 8 digits instead of strict 6 digits | Found & Fixed |
| SEC-04 | Medium | `apps/android` Room Cache | `local_diary`, `local_expenses`, `local_follow_ups` synced rows persisted across logout | Found & Fixed |
| SEC-05 | Medium | `apps/android` Logout | FCM device token was not deactivated on logout | Found & Fixed |
| SEC-06 | Low | `apps/android` AuthViewModel | Missing in-flight `isLoading` guards against rapid double-taps | Found & Fixed |

## SECTION 8, 9, 10 & 11 — Fixes, RLS, API & Android Security
- **Database & RLS:** Verified live `pg_policies` across all `public` tables (`profiles`, `farms`, `plots`, `crops`, `scan_reports`, `scan_feedback`, `follow_up_records`, `farm_diary`, `expenses`, `sync_queue`, `disease_knowledge`, `advisory_content`, `blog_posts`, `announcements`, `contact_messages`, `device_registrations`, `notifications`, `notification_deliveries`, `notification_preferences`, `admin_audit_log`). No broad `USING(true)` policies exist on private tables.
- **API:** `PUT /api/v1/profile` idempotently initializes `public.profiles` (`role: "farmer"`, `is_active: true`) under the user's own RLS-scoped JWT.
- **Android:** Added `clearSynced()` to `DiaryDao`, `ExpenseDao`, `FollowUpDao`, called in `AppContainer` `onSessionCleared`, and added `onBeforeLogout` FCM token deactivation (`DELETE /api/v1/notifications/device-token`).

## SECTION 12 — Authentication Flow
`RegisterScreen` (Full Name, Email, Mobile `+91`, Password, Confirm) -> `SupabaseAuthRepository.register` (rejects `identities: []`) -> `VerifyEmailOtpScreen` (strict 6-digit OTP) -> `POST /auth/v1/verify` (`type: "signup"`) -> `PUT /api/v1/profile` (idempotent upsert) -> Home Dashboard.

## SECTION 13 — Tests & Actual Results
- **`services/api-node`:** `npm run typecheck`, `npm test` (**18/18 test files, 70/70 tests passed**), `npm run build` passed.
- **`apps/admin`:** `npm run typecheck` and `npm run build` (22 routes) passed.
- **`apps/web`:** `npm run typecheck` and `npm run build` (36 routes) passed.
- **`apps/android`:** `./gradlew testDebugUnitTest lintDebug assembleDebug assembleRelease` passed (see Build Results below).
- **Live Supabase Signup Check:** Verified `POST /auth/v1/signup` with `demo.farmer02@example.test` returns `200` with `identities: []`, `access_token: false`.
- **Live Email OTP Delivery:** Unable to verify inbox receipt automatically until Supabase Dashboard `Confirm signup` template is confirmed to contain `{{ .Token }}`.

## SECTION 14 — Required Supabase Dashboard Settings (Manual Action)
1. Open **Supabase Dashboard → Authentication → Email Templates → Confirm signup**.
2. Set the body to include `{{ .Token }}`:
```html
<h2>CropDoctor AI — Email Verification</h2>
<p>Your 6-digit verification code is:</p>
<h1 style="letter-spacing: 6px;">{{ .Token }}</h1>
<p>This code expires in 60 minutes. If you did not request this, you can safely ignore this email.</p>
```
3. Keep **Confirm email** enabled (`mailer_autoconfirm = false`).

## SECTION 15 — Remaining Risks & Limitations
- Live inbox delivery of the 6-digit OTP email depends on Section 14 being saved in the Supabase Dashboard.
- Emulator UI screenshots were not captured because no Android emulator was booted in this session.

## SECTION 16, 17 & 18 — Files Changed, Builds & Git Status
- Modified/added across `apps/android` (`Dtos.kt`, `Validators.kt`, `AuthRepository.kt`, `AuthViewModel.kt`, `AuthScreens.kt`, `CropDoctorDatabase.kt`, `AppContainer.kt`, `AuthOtpValidationTest.kt`), `services/api-node` (`profileRepo.ts`, `profile.ts`, `profileUpsert.test.ts`), and `apps/web/public/downloads/` (`cropdoctor-ai-latest.apk`, `release-metadata.json`).
