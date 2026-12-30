# CropDoctor AI — Hostinger Single-Server Deployment Guide

## 1. Combined Single-Process Architecture (`Fastify 5 + Next.js 15`)
- **Primary Process:** `services/api-node/dist/server.js` (`SERVE_ADMIN_UI=true`)
- **Routing:**
  - `/api/v1/*` → Fastify 5 API (JWT auth, `@fastify/multipart`, `@fastify/rate-limit`, `@fastify/cors`, Pino logs)
  - `/login`, `/`, `/farmers`, `/farms`, `/scans`, `/diseases`, `/advisories`, `/blogs`, `/_next/*` → Next.js 15 Admin Panel (`apps/admin`) via `nextBridge.ts`
- **Public Website (`apps/web`):** Remains a separate frontend deployment (or separate Hostinger app) consuming `https://farmer.refixer.in/api/v1`.

---

## 2. Exact Hostinger Settings (Combined Deployment)
- **GitHub Repository:** `swarajfugare/CropDoctor-Ai`
- **Branch:** `main`
- **Root Directory:** `.` *(repository root)*
- **Node.js Version:** `20 LTS` or `22 LTS`
- **Build Command:** `npm run build` *(installs and builds `apps/admin` and `services/api-node`)*
- **Start Command:** `npm run start` *(runs `SERVE_ADMIN_UI=true node services/api-node/dist/server.js`)*
- **Domain:** `farmer.refixer.in` (`https://farmer.refixer.in`)
- **API Base URL:** `https://farmer.refixer.in/api/v1`
- **Health Check URL:** `https://farmer.refixer.in/api/v1/health`
- **Port Handling:** Hostinger injects `PORT` automatically; `env.ts` binds `HOST=0.0.0.0` on `PORT` (fallback `8001`).

---

## 3. Environment Variables in Hostinger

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

## 4. Logs, Health Checks, Resource Requirements & Rollback
- **Logs:** Pino JSON structured logs (`authorization`, `apikey`, `*.password`, `*.token` redacted).
- **Health Check:** `GET https://farmer.refixer.in/api/v1/health` → `200 OK` (`status: "ok"`, `database: "configured"`, `supabase_auth: "configured"`).
- **Resource Requirements:** ~180–300 MB RAM at runtime for one combined Node.js process; `npm run build` builds `apps/admin` and `services/api-node` sequentially.
- **Rollback Strategy:** If the combined deployment encounters an issue, revert Hostinger's **Root Directory** back to `apps/admin` and redeploy the previous working commit; `apps/admin/package.json` and `services/api-node/package.json` remain independently buildable.
