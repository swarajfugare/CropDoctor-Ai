# CropDoctor AI — Node.js API Migration Status

**Existing FastAPI backend (`services/backend`), Android (`apps/android`), `apps/web`, and MobileNetV3 model (`services/ai`) remain untouched and operational.**

## Migrated & Verified Endpoints (Phases 7.7 – 7.11: 44 Endpoints)
- **Phase 7.7 (10 endpoints):** `GET /api/v1/health`, `GET /api/v1/auth/me`, `GET/PUT /api/v1/profile`, `/api/v1/farms` CRUD (5 endpoints), `GET /api/v1/admin/me`
- **Phase 7.8 / 7.8.1 (19 endpoints):**
  - **Plots:** `GET/POST /api/v1/farms/:farm_id/plots`, `GET/PUT/DELETE /api/v1/plots/:plot_id`
  - **Crops:** `GET/POST /api/v1/plots/:plot_id/crops`, `GET/PUT/DELETE /api/v1/crops/:crop_id`
  - **Farm Diary:** `GET/POST /api/v1/diary`, `PUT/DELETE /api/v1/diary/:entry_id`
  - **Expenses:** `GET/POST /api/v1/expenses`, `PUT/DELETE /api/v1/expenses/:expense_id`
  - **Follow-ups:** `GET/POST /api/v1/follow-ups`, `PUT/DELETE /api/v1/follow-ups/:follow_up_id`
- **Phase 7.9 / 7.9.1 (4 endpoints — AI Crop Scans):**
  - `POST /api/v1/scans/analyze`, `GET /api/v1/scans`, `GET /api/v1/scans/:scan_id`, `POST /api/v1/scans/:scan_id/feedback`
- **Phase 7.10 / 7.10.1 (6 endpoints — Reports & Farmer Advisories):**
  - `GET /api/v1/reports/overview`, `GET /api/v1/reports/scans`, `GET /api/v1/reports/expenses`, `GET /api/v1/reports/crop-health/:crop_id`
  - `GET /api/v1/advisories`, `GET /api/v1/advisories/:advisory_id`
- **Phase 7.11 (5 endpoints — Public Website APIs):**
  - `GET /api/v1/public/diseases` (paginated `limit` 1..100, `offset` >= 0, `language` default `"mr"`, `crop_name`, `q`)
  - `GET /api/v1/public/diseases/:disease_id` (UUID validated, published only)
  - `GET /api/v1/public/blogs` (paginated `limit` 1..50, `offset` >= 0, `language` default `"mr"`, `q`)
  - `GET /api/v1/public/blogs/:slug` (slug + `language` lookup, published only)
  - `POST /api/v1/public/contact` (honeypot, rate limit, server-side `nodemailer` SMTP)

## Public Publication, Advisory & Contact Rules (Phase 7.11)
- **Public Diseases & Blogs (`SupabasePublicRepository`):** Uses `SUPABASE_ANON_KEY` (never service-role). Queries `disease_knowledge` (`is_published = true`) and `blog_posts` (`status = 'published'`), hiding draft, archived, and unpublished records (`404`) and never exposing admin-only notes.
- **Public Advisories:** Enforces `advisory_content.review_status = 'approved'` AND `disease_knowledge.is_published = true`.
- **Contact & SMTP (`SmtpEmailService`):** Validates `name`, `email`, `subject`, `message` (10..4000 chars), `language`, and hidden `website` honeypot (`422` if non-empty). Returns `202` only when `nodemailer` confirms SMTP acceptance, or `503 EMAIL_NOT_CONFIGURED` / `EMAIL_DELIVERY_FAILED` without leaking credentials.
- **Rate Limiting:** `/api/v1/public/contact` uses a single-process in-memory sliding window (`5` requests per `15` minutes per IP -> `429 RATE_LIMITED`), alongside global `@fastify/rate-limit`. Multi-instance Node deployments would require a shared Redis store.
- **Website Compatibility (`apps/web`):** Verified against `apps/web/src/lib/publicApi.ts`, `ContactForm.tsx`, and `sitemap.ts`; all paths, query parameters, response structures, SEO fields (`seo_title`, `meta_description`), and `mr`/`hi`/`en` support match.

## Tests Executed (Phase 7.11)
- **Node (`services/api-node`):** `npm run typecheck`, `npm run lint`, `npm test` (`6` test files, `29` tests passed using mocked/in-memory repositories and mocked SMTP), and `npm run build` — all exited `0`.
- **FastAPI (`services/backend`):** `.venv/bin/ruff check app tests` (`All checks passed!`) and `.venv/bin/pytest -q --ignore=tests/test_live_supabase.py` (`52 passed, 1 warning`).
- **Website (`apps/web`):** `npx tsc --noEmit && npm run build` — exited `0`, 33 static/dynamic routes built cleanly.
- **Android (`apps/android`):** `gradle testDebugUnitTest --no-daemon --rerun-tasks` (with JDK 17).

## Remaining Migration Work & Limitations
- **Unmigrated Endpoints:** Super Admin endpoints (`/api/v1/admin/*` beyond `/admin/me`).
- **Live Integration:** Live Supabase RLS/PostgREST/Storage, live Gemini API, and live SMTP delivery for `services/api-node` have not yet been executed from this sandbox.
- **Migration `0004`:** Diary/Expense/Follow-up `client_record_id` idempotency remains blocked until `0004_phase5_sync_idempotency.sql` is applied.
