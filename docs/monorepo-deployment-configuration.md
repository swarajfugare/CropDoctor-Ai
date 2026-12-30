# CropDoctor AI — Monorepo Deployment Configuration

Both `apps/web` and `apps/admin` deploy directly from `https://github.com/swarajfugare/CropDoctor-Ai` (`main`) using Hostinger's **Root Directory** setting — no repository splitting required.

## App 1: Public Website (`apps/web`)
- **Framework:** Next.js `15.x` (`^15.1.0`, tested on `15.5.31`)
- **Root Directory:** `apps/web`
- **Node.js Runtime:** 20 LTS or 22 LTS
- **Build Command:** `npm install && npm run build`
- **Start Command:** `npm run start`
- **Required Environment Variables (Public Only):**
  - `NEXT_PUBLIC_SITE_URL=https://your-domain.com`
  - `NEXT_PUBLIC_API_BASE_URL=https://api.your-domain.com/api/v1`

## App 2: Super Admin Panel (`apps/admin`)
- **Framework:** Next.js `15.x` (`^15.1.0`, tested on `15.5.31`)
- **Root Directory:** `apps/admin`
- **Node.js Runtime:** 20 LTS or 22 LTS
- **Build Command:** `npm install && npm run build`
- **Start Command:** `npm run start`
- **Required Environment Variables (Public Only — NEVER add `SUPABASE_SERVICE_ROLE_KEY`):**
  - `NEXT_PUBLIC_API_BASE_URL=https://api.your-domain.com/api/v1`
  - `NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co`
  - `NEXT_PUBLIC_SUPABASE_ANON_KEY=<your-anon-key>`

## Backend + AI (`services/backend` + `services/ai`) — VPS Only
- **Root Directory on VPS:** `services/backend`
- **Install:** `pip install ".[ai]"` (plus `".[redis]"` if using Redis rate limiting)
- **Start:** `uvicorn app.main:app --host 127.0.0.1 --port 8000 --proxy-headers` behind Nginx + TLS.
- **CORS & Trusted Hosts:** Set `CORS_ALLOWED_ORIGINS=https://your-domain.com,https://admin.your-domain.com` and `TRUSTED_HOSTS=api.your-domain.com`.
