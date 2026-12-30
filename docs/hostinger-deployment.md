# CropDoctor AI — Hostinger Deployment & Supabase Login Configuration Guide

## 1. Root Cause of `"Supabase client environment variables are not configured."`
- **Source File:** `apps/admin/src/lib/adminApi.ts` (lines 3–4, 50–53)
- **Affected App:** **Super Admin Panel (`apps/admin`)** (deployed at `https://farmer.refixer.in/`).
- **Why it happens:** `signInAsAdmin()` checks `SUPABASE_URL` (`process.env.NEXT_PUBLIC_SUPABASE_URL`) and `SUPABASE_ANON_KEY` (`process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY`). In Next.js 15, `NEXT_PUBLIC_*` variables are **inlined into the browser bundle at build time (`next build`)**. If they are missing during Hostinger's build step (or added only after the build without redeploying), both default to `""` and login throws `"Supabase client environment variables are not configured."`.

---

## 2. Environment Variable Reference

| Variable Name | Used By | Required | Public or Secret |
|---|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | `apps/admin` | **Yes** | Public (`https://<project-ref>.supabase.co`) |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | `apps/admin` | **Yes** | Public (Supabase anon/publishable key) |
| `NEXT_PUBLIC_API_BASE_URL` | `apps/admin`, `apps/web` | **Yes** | Public (`https://<api-domain>/api/v1`) |
| `NEXT_PUBLIC_SITE_URL` | `apps/web` | **Yes** | Public (`https://<web-domain>`) |
| `SUPABASE_URL` | `services/api-node` / `services/backend` | **Yes** | Server-side config |
| `SUPABASE_ANON_KEY` | `services/api-node` / `services/backend` | **Yes** | Server-side config |
| `SUPABASE_JWT_SECRET` | `services/api-node` / `services/backend` | **Yes** | **Secret (Server-Only)** |
| `SUPABASE_SERVICE_ROLE_KEY` | `services/api-node` / `services/backend` | **Yes** (for private scan storage) | **Secret (Server-Only — NEVER add to `apps/admin` or `apps/web`)** |
| `GEMINI_API_KEY` | `services/api-node` | **Yes** (for AI scans) | **Secret (Server-Only)** |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USERNAME`, `SMTP_PASSWORD`, `SMTP_FROM_EMAIL`, `CONTACT_ADMIN_EMAIL` | `services/api-node` / `services/backend` | Optional (for contact form) | **Secret (`SMTP_PASSWORD` is Server-Only)** |

> **Security Rule:** NEVER put `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_JWT_SECRET`, `GEMINI_API_KEY`, or `SMTP_PASSWORD` in `apps/admin` or `apps/web`.

---

## 3. Hostinger Application Settings (`apps/admin` at `farmer.refixer.in`)
- **Repository:** `https://github.com/swarajfugare/CropDoctor-Ai` (`main` branch)
- **Root Directory:** `apps/admin`
- **Node.js Version:** `20 LTS` or `22 LTS`
- **Build Command:** `npm install && npm run build`
- **Start Command:** `npm run start` *(runs `next start -p 3001`; or Hostinger's `PORT` override)*

### Public Website (`apps/web`) Reference
- **Root Directory:** `apps/web`
- **Build Command:** `npm install && npm run build`
- **Start Command:** `npm run start`
- **Required Env Vars:** `NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_API_BASE_URL` (does not use `NEXT_PUBLIC_SUPABASE_*`).

---

## 4. Safe Redeployment Steps in Hostinger
1. Open the Hostinger hPanel for the **`farmer.refixer.in`** Node.js / Next.js application (`Root Directory: apps/admin`).
2. Go to **Environment Variables** and add (with no trailing spaces or quotes):
   - `NEXT_PUBLIC_SUPABASE_URL` = your existing Supabase Project URL (`https://<project-ref>.supabase.co`)
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY` = your existing Supabase `anon` public key
   - `NEXT_PUBLIC_API_BASE_URL` = your live backend API URL ending in `/api/v1`
3. Confirm **`SUPABASE_SERVICE_ROLE_KEY` is NOT present** in `apps/admin`.
4. Trigger a **fresh Rebuild & Redeploy** (mandatory so Next.js `next build` bakes the `NEXT_PUBLIC_*` values into the client bundle).
5. Ensure the backend `CORS_ALLOWED_ORIGINS` includes `https://farmer.refixer.in`.

---

## 5. Post-Deployment Login Verification
1. Open `https://farmer.refixer.in/login` and sign in with your existing Super Admin account.
2. Confirm `"Supabase client environment variables are not configured."` no longer appears.
3. Verify the browser calls `<SUPABASE_URL>/auth/v1/token?grant_type=password` and then `<API_BASE_URL>/admin/me` (`200 OK`), redirects to the Admin Dashboard, persists across page refresh (`sessionStorage`), and signs out cleanly (`setStoredToken(null)`).
4. Confirm an ordinary farmer account is rejected with `403` (`"Access denied. This account does not have Super Admin privileges."`).
