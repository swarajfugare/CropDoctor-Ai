# CropDoctor AI — Hostinger Single-Server Deployment Guide

## 1. Combined Single-Process Architecture (`Fastify 5 + Next.js 15`)
- **Primary Process:** `services/api-node/dist/server.js` (`SERVE_ADMIN_UI=true`)
- **Routing:**
  - `/api/v1/*` → Fastify 5 API (JWT auth, `@fastify/multipart`, `@fastify/rate-limit`, `@fastify/cors`, Pino logs)
  - `/login`, `/`, `/farmers`, `/farms`, `/scans`, `/diseases`, `/advisories`, `/blogs`, `/_next/*` → Next.js 15 Admin Panel (`apps/admin`) via `nextBridge.ts`
- **Public Website (`apps/web`):** Remains a separate frontend deployment consuming `https://farmer.refixer.in/api/v1`.

---

## 2. Exact Hostinger Settings (Combined Deployment)
- **GitHub Repository:** `swarajfugare/CropDoctor-Ai`
- **Branch:** `main`
- **Root Directory:** `.` *(repository root)*
- **Node.js Version:** `20 LTS` or `22 LTS` (`22.x` recommended)
- **Build Command:** `npm run build`
- **Start Command:** `npm run start`
- **Output Directory:** `.next` *(default — do NOT change to `apps/admin/.next`!)*
- **Domain:** `farmer.refixer.in` (`https://farmer.refixer.in`)
- **API Base URL:** `https://farmer.refixer.in/api/v1`
- **Health Check URL:** `https://farmer.refixer.in/api/v1/health`
- **Port Handling:** Hostinger injects `PORT` automatically; `env.ts` binds `HOST=0.0.0.0` on `PORT` (fallback `8001`).

### Runtime Packaging Details
During `npm run build`, the root [`package.json`](../package.json) runs:
1. `npm --prefix apps/admin install && npm --prefix apps/admin run build` → compiles Next.js to `apps/admin/.next`.
2. `npm --prefix services/api-node install && npm --prefix services/api-node run build` → compiles Fastify TypeScript to `services/api-node/dist`.
3. `node scripts/prepare-hostinger-output.mjs` → validates both build outputs and copies `apps/admin/.next` to `./.next` at the repository root so Hostinger's `.next` output-directory check succeeds without omitting `services/api-node/dist` or runtime `node_modules`.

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
| `SUPABASE_URL` | **Yes** | Supabase Project URL |
| `SUPABASE_ANON_KEY` | **Yes** | User-scoped RLS DB queries & public reads |
| `SUPABASE_JWT_SECRET` | **Yes** | Local `HS256` JWT verification |
| `SUPABASE_SERVICE_ROLE_KEY` | **Yes** | Private `crop-scans-private` storage upload & signed URLs |
| `CORS_ALLOWED_ORIGINS` | **Yes** | `https://farmer.refixer.in` (add `https://<web-domain>` if `apps/web` calls this API) |
| `GEMINI_API_KEY` | **Yes** (for AI scans) | Server-side Gemini Vision screening |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USERNAME`, `SMTP_PASSWORD`, `SMTP_USE_TLS`, `SMTP_FROM_EMAIL`, `CONTACT_ADMIN_EMAIL` | Optional | Required only if enabling `/api/v1/public/contact` |

---

## 4. Health Checks & Rollback Strategy
- **Health Check:** `GET https://farmer.refixer.in/api/v1/health` → `200 OK` (`status: "ok"`, `database: "configured"`, `supabase_auth: "configured"`).
- **Rollback Strategy:** If the combined deployment encounters an issue, revert Hostinger's **Root Directory** back to `apps/admin` (Output Directory `.next`) and redeploy the previous working commit; `apps/admin/package.json` and `services/api-node/package.json` remain independently buildable.
