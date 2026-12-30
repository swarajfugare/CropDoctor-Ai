# CropDoctor AI — Node.js API Migration Status

**Existing FastAPI backend (`services/backend`), Android (`apps/android`), `apps/web`, and MobileNetV3 model (`services/ai`) remain untouched and operational.**

## Migrated & Verified Endpoints (Phases 7.7 – 7.11.1: 44 Endpoints)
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
- **Phase 7.11 / 7.11.1 (5 endpoints — Public Website APIs):**
  - `GET /api/v1/public/diseases`, `GET /api/v1/public/diseases/:disease_id`
  - `GET /api/v1/public/blogs`, `GET /api/v1/public/blogs/:slug`
  - `POST /api/v1/public/contact`

## Contact Email, Rate-Limiting & Reverse-Proxy Semantics (Phase 7.11.1)
- **Contact Response Semantics:** `POST /api/v1/public/contact` returns `202` `{ status: "accepted", message: "Your message has been accepted for delivery by our mail server." }` only when `nodemailer` confirms the SMTP relay accepted the recipient (`rejected.length === 0 && accepted.length > 0`). It never claims final inbox delivery.
- **SMTP Failure Behaviour:** Unconfigured SMTP returns `503 EMAIL_NOT_CONFIGURED`; connection timeouts, auth failures, or rejected recipients return `503 EMAIL_DELIVERY_FAILED` with zero credential, host, or stack-trace leakage.
- **Rate Limiting & `trustProxy`:** Fastify runs with `trustProxy` disabled (`false`), so `request.ip` uses the TCP socket address and ignores spoofed `X-Forwarded-For` headers. Global `@fastify/rate-limit` (`60/min`) runs `onRequest`, and `/public/contact` enforces a single-process in-memory sliding window (`5` requests / `15` minutes per `request.ip` -> `429 RATE_LIMITED`) after validation/honeypot checks.
- **Reverse-Proxy & Multi-Process Limitations:** In-memory rate limits reset on process restart and are not shared across multiple Node workers; Hostinger reverse-proxy IP forwarding behaviour cannot be verified from this sandbox (if all traffic arrives from one local proxy IP with `trustProxy: false`, visitors share one bucket).

## Public-Content Security (Phase 7.11.1)
- `SupabasePublicRepository` and `SupabaseAdvisoryRepository` require `SUPABASE_ANON_KEY` and never use `SUPABASE_SERVICE_ROLE_KEY`.
- Draft/archived blogs, unpublished diseases, unapproved advisories, and admin-only fields are excluded from all public responses (`404` on detail lookups).

## Tests Executed (Phase 7.11.1)
- **Node (`services/api-node`):** `npm run typecheck`, `npm run lint`, `npm test` (`6` test files, `30` tests passed using mocked/in-memory repositories and mocked SMTP), and `npm run build` — all exited `0`.
- **FastAPI (`services/backend`):** `.venv/bin/ruff check app tests` (`All checks passed!`) and `.venv/bin/pytest -q --ignore=tests/test_live_supabase.py` (`52 passed, 1 warning`).
- **Website (`apps/web`):** `npx tsc --noEmit && npm run build` — exited `0`, 33 routes built.
- **Android (`apps/android`):** `gradle testDebugUnitTest --no-daemon --rerun-tasks` (with JDK 17).

## Remaining Production Limitations
- Super Admin endpoints (`/api/v1/admin/*` beyond `/admin/me`) remain unmigrated.
- Live Supabase, live Gemini, live SMTP, and Hostinger reverse-proxy behaviour have not yet been verified against live infrastructure.
- Diary/Expense/Follow-up `client_record_id` idempotency remains blocked until migration `0004` is applied.
