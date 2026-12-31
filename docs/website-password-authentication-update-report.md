# CropDoctor AI — Website Password Authentication Update Report

## 1. Previous Authentication Architecture & Root Cause
- `apps/web` previously contained only public informational pages and had no farmer login, signup, or web dashboard routes (`apps/admin` held `/login` for Super Admin).
- Supabase Auth's `mailer_autoconfirm = false` is a project-wide setting required to enforce **mandatory 6-digit Email OTP** on `apps/android`. Disabling `mailer_autoconfirm` globally would have weakened Android OTP enforcement.
- Furthermore, commit `711036f` updated `services/api-node/src/middleware/auth.ts` to reject JWTs with `user_metadata.email_verified === false` or missing `email_confirmed_at`.

## 2. Clean Platform Separation (Website Direct Password vs Android Mandatory OTP)
| Feature | Website (`apps/web`) | Android (`apps/android`) |
|---|---|---|
| Signup using email/password | Yes (`POST /api/v1/web/auth/signup`) | Yes (`POST /auth/v1/signup`) |
| Mandatory Email OTP verification | **No** (`email_confirm: true` server-side) | **Yes** (6-digit OTP via `POST /auth/v1/verify`) |
| Direct login after password | Yes (`POST /api/v1/web/auth/login`) | Only after `email_confirmed_at` is set |
| Protected APIs & RLS | Enforced via verified Supabase JWT | Enforced via verified Supabase JWT + `email_verified` |

## 3. Changes Implemented
- **Backend (`services/api-node/src/routes/webAuth.ts`, `src/app.ts`):**
  - `POST /api/v1/web/auth/signup`: Rate-limited, normalizes email & `+91` mobile number, creates a confirmed user server-side via `createServiceStorageClient` (`email_confirm: true`, `signup_channel: "web"`), rejects duplicate emails (`409 Conflict`), signs in immediately to return real Supabase tokens, and initializes `public.profiles` via `profileRepo.upsertForNewUser` under the user's RLS-scoped JWT.
  - `POST /api/v1/web/auth/login`: Rate-limited, authenticates email + password, rejects invalid credentials (`401 "Invalid email or password. Please try again."`), checks `profiles.is_active` (`403` if suspended), and blocks unverified Android-created accounts (`403`) until OTP verification.
  - `POST /api/v1/web/auth/forgot-password` & `POST /api/v1/web/auth/refresh`.
- **Website (`apps/web`):**
  - Added `apps/web/src/lib/webAuth.ts` (session persistence, automatic token refresh, protected `webFetchJson`, logout cleanup).
  - Added multilingual (`mr`, `hi`, `en`) routes: `/[lang]/signup`, `/[lang]/login`, `/[lang]/forgot-password`, and `/[lang]/dashboard`.
  - Added **Sign In** CTA in `apps/web/src/components/SiteHeader.tsx`.
- **Android (`apps/android`):** Unchanged — mandatory 6-digit Email OTP verification remains enforced on signup, login, startup, and backend APIs.

## 4. Verification Results
- **`services/api-node`:** `npm run typecheck`, `npm test` (**20/20 test files, 72/72 tests passed**, including `test/webAuth.test.ts` and `test/emailVerificationGuard.test.ts`), and `npm run build` passed.
- **`apps/web`:** `npm run typecheck` and `npm run build` passed (40 routes including `/[lang]/login`, `/[lang]/signup`, `/[lang]/forgot-password`, `/[lang]/dashboard`).
- **`apps/admin`:** `npm run typecheck` and `npm run build` passed (22 routes).
- **`hostinger-output/`:** `node scripts/prepare-hostinger-output.mjs` succeeded.
