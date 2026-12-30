# CropDoctor AI — Backend Production Environment Template

Configure these variables strictly in your hosting provider's encrypted secret manager. **Never commit `.env` or real secret values to Git.**

## Core Application
| Variable | Required | Example / Notes |
|---|---|---|
| `APP_ENV` | Yes | `production` |
| `LOG_LEVEL` | Yes | `INFO` |
| `BACKEND_HOST` | Yes | `0.0.0.0` |
| `BACKEND_PORT` | Yes | `8000` (or host-assigned `$PORT`) |
| `CORS_ALLOWED_ORIGINS` | Yes | Exact HTTPS origins for public web & admin panel only (enforced in `production`; no `*` or HTTP) |
| `TRUSTED_HOSTS` | Yes | Comma-separated allowed hostnames (e.g. `api.your-domain.com`) for `TrustedHostMiddleware` |
| `ENABLE_API_DOCS` | Optional | Defaults to `false` when `APP_ENV=production` (`true` in dev) |
| `RATE_LIMIT_PER_MINUTE` | Yes | `60` (tune per load profile) |
| `REDIS_URL` | Optional | Shared Redis URL for multi-worker rate limiting (`pip install ".[redis]"`) |
| `RATE_LIMIT_FAIL_OPEN` | Optional | `true` (allow on Redis outage) or `false` (return safe `503`) |

## Supabase & PostgreSQL
| Variable | Required | Notes |
|---|---|---|
| `SUPABASE_URL` | Yes | Project HTTPS URL |
| `SUPABASE_ANON_KEY` | Yes | Public anon key |
| `SUPABASE_SERVICE_ROLE_KEY` | Yes | **SERVER-SIDE ONLY** — private storage uploads & signed URLs |
| `SUPABASE_JWT_SECRET` | Optional if ES256 | Used for HS256; ES256 tokens verify via `/auth/v1/user` |
| `DATABASE_URL` | Yes | PostgreSQL connection string (`postgresql://` auto-normalized to `psycopg2`) |
| `SUPABASE_STORAGE_BUCKET_SCANS` | Yes | `crop-scans-private` (must stay private) |
| `SUPABASE_STORAGE_BUCKET_PUBLIC` | Yes | `public-assets` |

## AI Model & Uploads
| Variable | Required | Notes |
|---|---|---|
| `AI_MODEL_DIR` | Yes | Absolute path to directory containing `best_model.pt` and `model_metadata.json` |
| `AI_CONFIDENCE_THRESHOLD` | Yes | `0.70` (keep abstention threshold conservative) |
| `MAX_UPLOAD_SIZE_MB` | Yes | `5` |
| `ALLOWED_IMAGE_TYPES` | Yes | `image/jpeg,image/png,image/webp` |

## Contact Form Email (SMTP — Optional until enabled)
| Variable | Required | Notes |
|---|---|---|
| `SMTP_HOST` | For email | SMTP server hostname |
| `SMTP_PORT` | For email | `587` |
| `SMTP_USERNAME` | For email | SMTP auth username |
| `SMTP_PASSWORD` | For email | **SERVER-SIDE ONLY** |
| `SMTP_FROM_EMAIL` | For email | Verified sender address |
| `SMTP_USE_TLS` | For email | `true` |
| `CONTACT_ADMIN_EMAIL` | For email | Recipient for contact form inquiries |
