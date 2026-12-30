# CropDoctor AI — Backend Production Security Checklist

## Transport & Access
- [ ] HTTPS/TLS termination enabled; plain HTTP redirected or blocked
- [x] `CORS_ALLOWED_ORIGINS` strictly enforces explicit HTTPS origins in `production` (no localhost, no `*`)
- [x] `TRUSTED_HOSTS` wired via Starlette `TrustedHostMiddleware`
- [x] OpenAPI `/docs`, `/redoc`, and `/openapi.json` disabled by default when `APP_ENV=production` (`ENABLE_API_DOCS`)
- [ ] Hosting firewall allows inbound traffic only on HTTPS proxy port

## Authentication & Authorization
- [ ] Every farmer endpoint derives owner ID solely from verified Supabase JWT `sub`
- [ ] Every `/api/v1/admin/*` endpoint enforces `require_super_admin` (`role == 'super_admin'` and `is_active == True`)
- [ ] Row Level Security (RLS) enabled on all 14 Supabase PostgreSQL tables
- [ ] Zero `DELETE` endpoints exposed under `/api/v1/admin/*`

## Storage, Uploads & Secrets
- [ ] `crop-scans-private` bucket remains private (unauthenticated `/object/public/` returns `400`/`404`)
- [ ] Signed URL expiry kept short (`900s` / 15 minutes)
- [ ] Image uploads restricted to `MAX_UPLOAD_SIZE_MB=5` and `image/jpeg,image/png,image/webp`
- [ ] `SUPABASE_SERVICE_ROLE_KEY` and `SMTP_PASSWORD` stored exclusively in server secret manager
- [ ] Safe JSON error handlers verified (zero tracebacks or secrets leaked on `500`/`503`)

## AI Safety & Dependencies
- [ ] `mobilenetv3-small-v1` honest abstention (`0.70`) preserved
- [ ] UI and API responses clearly note PlantDoc field-test accuracy is **`32.75%`** (not production-grade field diagnosis)
- [ ] Dependencies pinned/audited (`torch`, `torchvision`, `opencv-python-headless`, `pillow` documented separately from minimal `pyproject.toml` if deploying AI inference)

## Operations
- [ ] Multi-instance deployments replace in-memory rate limiting with Redis/gateway rate limiting
- [ ] Automated backups enabled on Supabase PostgreSQL
- [ ] Android release build configured with the exact production HTTPS `API_BASE_URL`
