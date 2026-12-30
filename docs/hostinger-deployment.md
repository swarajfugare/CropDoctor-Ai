# CropDoctor AI — Hostinger Custom Node.js Deployment Guide

## 1. Combined Single-Process Architecture (`Fastify 5 + Next.js 15`)
- **Primary Process:** `server.js` (Hostinger root wrapper that loads `services/api-node/dist/server.js` in the same Node.js process with `SERVE_ADMIN_UI=true`)
- **Routing:**
  - `/api/v1/*` → Fastify 5 API (JWT auth, `@fastify/multipart`, `@fastify/rate-limit`, `@fastify/cors`, Pino logs)
  - `/login`, `/`, `/farmers`, `/farms`, `/scans`, `/diseases`, `/advisories`, `/blogs`, `/_next/*` → Next.js 15 Admin Panel (`apps/admin`) via `nextBridge.ts`
- **Public Website (`apps/web`):** Remains a separate frontend deployment consuming `https://farmer.refixer.in/api/v1`.

---

## 2. Exact Hostinger Settings (Custom Node.js `"Other"` Application)
Convert the Hostinger application from the Next.js preset to **`Other`** so Hostinger executes our Fastify entry file instead of generating its own Next.js server wrapper:

- **Application type:** `Other`
- **GitHub Repository:** `swarajfugare/CropDoctor-Ai`
- **Branch:** `main`
- **Root:** `./`
- **Node:** `22.x`
- **Package manager:** `npm`
- **Build command:** `npm run build`
- **Output directory:** `hostinger-output`
- **Entry file (Hostinger startup file):** `server.js`
  - Hostinger's LiteSpeed Node.js launcher (`lsnode.js`) looks for `nodejs/server.js` at the published root.
  - Both repository-root [server.js](../server.js) and staged `hostinger-output/server.js` are provided as lightweight CommonJS wrappers generated/maintained for `npm run build` that load `services/api-node/dist/server.js` in the **same Node.js process** (whether Hostinger publishes `./` or `hostinger-output/` as `nodejs/`).
- **Runtime environment:**
  - `SERVE_ADMIN_UI=true`
  - `NODE_ENV=production`
- **Domain:** `farmer.refixer.in` (`https://farmer.refixer.in`)
- **API Base URL:** `https://farmer.refixer.in/api/v1`
- **Health Check URL:** `https://farmer.refixer.in/api/v1/health`

### Port Handling & Runtime Path Resolution
- Hostinger injects `PORT` dynamically; `services/api-node/src/config/env.ts` binds `HOST=0.0.0.0` on `process.env.PORT` (fallback `8001`). Never hardcodes port `3000`.
- Inside `hostinger-output/`, `services/api-node/dist/config/env.js` resolves `adminDir` relatively (`../../../../apps/admin` → `hostinger-output/apps/admin`), and `nextBridge.js` loads `next` from `hostinger-output/apps/admin/node_modules`.
- `scripts/prepare-hostinger-output.mjs` prunes dev-only packages (`typescript`, `eslint`, `vitest`, `tsx`, `@types`), `.env*`, `.git`, `.cache`, and `*.map` files before validating all required runtime paths.

---

## 3. Environment Variables in Hostinger

See [`.env.hostinger.example`](../.env.hostinger.example) for the complete copy-paste template.

### Public Frontend Build-Time Variables (Inlined by `next build` — NEVER put secrets here)
| Variable Name | Value / Purpose |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Your Supabase Project URL (`https://<project-ref>.supabase.co`) |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Your Supabase `anon` public key |
| `NEXT_PUBLIC_API_BASE_URL` | `https://farmer.refixer.in/api/v1` |

### Server-Only Backend Runtime Variables (NEVER prefix with `NEXT_PUBLIC_`)
| Variable Name | Required? | Purpose |
|---|---|---|
| `NODE_ENV` | **Yes** | `production` (enforces HTTPS CORS validation) |
| `SERVE_ADMIN_UI` | **Yes** | `true` (enables Next.js Admin serving inside Fastify) |
| `SUPABASE_URL` | **Yes** | Supabase Project URL |
| `SUPABASE_ANON_KEY` | **Yes** | User-scoped RLS DB queries & public reads |
| `SUPABASE_JWT_SECRET` | **Yes** | Local `HS256` JWT verification |
| `SUPABASE_SERVICE_ROLE_KEY` | **Yes** | Private `crop-scans-private` storage upload & signed URLs |
| `CORS_ALLOWED_ORIGINS` | **Yes** | `https://farmer.refixer.in` (add `https://<web-domain>` if `apps/web` calls this API) |
| `GEMINI_API_KEY` | **Yes** (for AI scans) | Server-side Gemini Vision screening |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USERNAME`, `SMTP_PASSWORD`, `SMTP_USE_TLS`, `SMTP_FROM_EMAIL`, `CONTACT_ADMIN_EMAIL` | Optional | Required only if enabling `/api/v1/public/contact` |

---

## 4. Deployment Verification & Rollback
- **Post-Deploy Verification:**
  1. `GET https://farmer.refixer.in/api/v1/health` → `200 OK` (`status: "ok"`, `database: "configured"`, `supabase_auth: "configured"`).
  2. `GET https://farmer.refixer.in/login` → `200 OK` (Admin login UI).
  3. `GET https://farmer.refixer.in/api/v1/admin/me` (no token) → `401`.
  4. Sign in with your Super Admin account at `https://farmer.refixer.in/login` and verify Dashboard loads.
- **Rollback Strategy:** Revert Hostinger's application type back to Next.js (`Root Directory: apps/admin`, `Output Directory: .next`) and redeploy the previous working commit; `apps/admin` and `services/api-node` remain independently buildable.
- **Troubleshooting `503 Service Unavailable`:**
  - Verify **Output directory** is `hostinger-output` and **Entry file** is `server.js` (Hostinger's `lsnode.js` requires `nodejs/server.js` at the published root; `hostinger-output/server.js` internally loads `services/api-node/dist/server.js`).
  - Verify `CORS_ALLOWED_ORIGINS` is explicitly set to `https://farmer.refixer.in` when `NODE_ENV=production` (without it, `env.ts` rejects the localhost fallback and exits on startup).
  - Verify `SERVE_ADMIN_UI=true` is set in Hostinger's environment variables so Fastify initializes `nextBridge.ts`.

---

## 5. Production Backup & Recovery Checklist
- **Supabase Database Backups:** Verify daily automated backups in Supabase Dashboard → *Database → Backups* (or take a logical `pg_dump --schema=public` snapshot before any future schema migration). Never run destructive restore tests against the live production database.
- **Supabase Storage (`crop-scans-private`):** Database backups do **not** back up object files in `crop-scans-private`. Retain `scan_reports.image_path` references and schedule periodic object sync/export if long-term image retention is required.
- **Environment Variable Backup:** Store an encrypted offline copy of all Hostinger runtime and build-time env vars (`SUPABASE_*`, `GEMINI_API_KEY`, `CORS_ALLOWED_ORIGINS`, `SMTP_*`) in a password manager — never commit `.env` or `.env.local` to Git.
- **Hostinger Deployment Rollback:** In Hostinger → *Deployments*, redeploy the previous known-good commit from `swarajfugare/CropDoctor-Ai` (`main`) or revert the commit in Git (`git revert <sha> && git push origin main`).
- **Git Commit Recovery:** All production releases are tagged on `main` (`a339f03` and subsequent commits); use `git log --oneline` and `git checkout <sha>` to inspect or restore any prior release state.
