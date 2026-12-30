# CropDoctor AI — Node.js API Migration Status

**Existing FastAPI backend (`services/backend`), Android (`apps/android`), `apps/web`, and MobileNetV3 model (`services/ai`) remain untouched and operational.**

## Migrated & Verified Endpoints (Phases 7.7 – 7.12: 65 Endpoints — 100% FastAPI API Parity)
- **Phase 7.7 (10 endpoints):** `GET /api/v1/health`, `GET /api/v1/auth/me`, `GET/PUT /api/v1/profile`, `/api/v1/farms` CRUD (5 endpoints), `GET /api/v1/admin/me`
- **Phase 7.8 / 7.8.1 (19 endpoints):** Plots (`5`), Crops (`5`), Farm Diary (`4`), Expenses (`4`), Follow-ups (`4` — `19` core CRUD routes + `GET /plots/:plot_id` & `GET /crops/:crop_id`)
- **Phase 7.9 / 7.9.1 (4 endpoints — AI Crop Scans):** `POST /api/v1/scans/analyze`, `GET /api/v1/scans`, `GET /api/v1/scans/:scan_id`, `POST /api/v1/scans/:scan_id/feedback`
- **Phase 7.10 / 7.10.1 (6 endpoints — Reports & Farmer Advisories):** `GET /api/v1/reports/overview`, `GET /api/v1/reports/scans`, `GET /api/v1/reports/expenses`, `GET /api/v1/reports/crop-health/:crop_id`, `GET /api/v1/advisories`, `GET /api/v1/advisories/:advisory_id`
- **Phase 7.11 / 7.11.1 (5 endpoints — Public Website APIs):** `GET /api/v1/public/diseases`, `GET /api/v1/public/diseases/:disease_id`, `GET /api/v1/public/blogs`, `GET /api/v1/public/blogs/:slug`, `POST /api/v1/public/contact`
- **Phase 7.12 (21 remaining Admin endpoints):**
  - **General:** `GET /api/v1/admin/overview`, `GET /api/v1/admin/audit-logs`, `GET /api/v1/admin/farmers`, `GET /api/v1/admin/farmers/:farmer_id`, `GET /api/v1/admin/farms`, `GET /api/v1/admin/farms/:farm_id`
  - **Scans & Diseases:** `GET /api/v1/admin/scans`, `GET /api/v1/admin/scans/:scan_id`, `POST /api/v1/admin/scans/:scan_id/review`, `GET/POST /api/v1/admin/diseases`, `GET/PUT /api/v1/admin/diseases/:disease_id`
  - **Advisories:** `GET/POST /api/v1/admin/advisories`, `GET/PUT /api/v1/admin/advisories/:advisory_id`
  - **Blogs:** `GET/POST /api/v1/admin/blogs`, `GET/PUT /api/v1/admin/blogs/:blog_id`

## Security & Audit Logging (Phase 7.12)
- Every `/api/v1/admin/*` route enforces JWT verification + `profiles.role === 'super_admin'` + `profiles.is_active === true` (`401` unauthenticated, `403` ordinary farmer or inactive Super Admin).
- Every scan review, disease create/update, advisory create/update, and blog create/update records an append-only entry in `admin_audit_log` (`id`, `admin_id`, `action`, `target_type`, `target_id`, `metadata`, `created_at`).
- Private scan images in `GET /api/v1/admin/scans/:scan_id` use 900s signed URLs via `StorageService`.

## Tests Executed (Phase 7.12)
- **Node (`services/api-node`):** `npm run typecheck`, `npm run lint`, `npm test` (`7` test files, `32` tests passed using mocked/in-memory repositories), and `npm run build` — all exited `0`.
- **Admin (`apps/admin`):** `npm run typecheck && npm run build` — exited `0`.
- **FastAPI (`services/backend`):** `.venv/bin/ruff check app tests` (`All checks passed!`) and `.venv/bin/pytest -q --ignore=tests/test_live_supabase.py` (`52 passed, 1 warning`).

## Remaining Blockers
- Live Supabase integration testing against production RLS/tables for `services/api-node` has not yet been executed from this sandbox.
- Phase 7.13 (Next.js + Fastify single-process integration) is pending user approval.
