# CropDoctor AI — Backend Production Deployment Guide

## Architecture
- **Runtime:** Python 3.11 / FastAPI (`services/backend/app/main.py`)
- **ASGI Server:** Uvicorn (single worker for in-memory rate limiters, or behind reverse proxy with Redis rate limiting for multi-worker scaling)
- **Database & Auth:** Supabase PostgreSQL + Supabase Auth (JWT `HS256` or remote `ES256` via `/auth/v1/user`)
- **Private Storage:** Supabase Storage bucket `crop-scans-private` (15-minute signed URLs only)
- **AI Inference:** Local PyTorch checkpoint (`mobilenetv3-small-v1`, `best_model.pt` + `model_metadata.json`) mounted via `AI_MODEL_DIR`

## Start Command (Behind HTTPS Reverse Proxy)
```bash
uvicorn app.main:app --host 0.0.0.0 --port 8000 --proxy-headers --forwarded-allow-ips="*"
```
**Do not expose Uvicorn directly over plain HTTP to the internet.** Always terminate TLS/HTTPS at the hosting platform or reverse proxy (Nginx / Caddy / Render / Fly.io / Railway / Cloud Run).

## Health Check & Readiness
- Endpoint: `GET /api/v1/health`
- Expected response (`HTTP 200`):
  - `"status": "ok"`
  - `"database": "configured"`
  - `"supabase_auth": "configured"`
  - `"ai_model": "ready"`
  - `"model_version": "mobilenetv3-small-v1"`

## Logging & Observability
- Structured JSON logs to stdout with `X-Request-ID` correlation headers.
- Do not log `Authorization` headers, JWTs, passwords, SMTP credentials, or `SUPABASE_SERVICE_ROLE_KEY`.

## Rollback Procedure
1. Retain the previous container/release revision and `model_metadata.json` version tag.
2. If health checks fail or error rate spikes, revert traffic to the previous revision immediately.
3. Because Phase 1–7 database schema changes are additive and migrations `0004`/`0005` are not applied, application rollbacks require no destructive database actions.

## Production Deployment Note
No production domain or hosting provider is currently configured in this repository. Do not deploy to an arbitrary provider or invent a URL. Complete `docs/backend-production-environment.md` and `docs/backend-production-security-checklist.md` before cutting over.
