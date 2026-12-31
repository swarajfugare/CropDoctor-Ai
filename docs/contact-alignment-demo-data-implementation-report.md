# CropDoctor AI — Contact Form Fix, Website Alignment & Demo Data Implementation Report

**Baseline Commit:** `c5b1dac`  
**Scope:** `database/migrations`, `services/api-node`, `apps/web`, `apps/admin`, `scripts/seed-demo-data.ts`  

---

## 1. Contact Form Root-Cause & End-to-End Fix
- **Root Cause:**
  1. `database/migrations/` had no `contact_messages` table.
  2. `POST /api/v1/public/contact` in `services/api-node/src/routes/public.ts` only called `emailService.sendContactNotification(...)` and returned `503` whenever SMTP was unconfigured, never saving submissions to PostgreSQL.
  3. `apps/admin` had no `/contact-messages` page or `/api/v1/admin/contact-messages` endpoints.
- **Fix Implemented:**
  - **Migration (`database/migrations/0008_contact_messages_and_announcements.sql`):** Added `public.contact_messages` (`id`, `name`, `email`, `mobile_number`, `subject`, `message`, `category`, `language`, `status`, `is_read`, `admin_notes`, `dedupe_hash`, `email_notification_status`, `created_at`, `updated_at`) and `public.announcements` with strict RLS policies (`anon` INSERT on `contact_messages`, `super_admin` full access).
  - **API (`services/api-node`):**
    - `POST /api/v1/public/contact`: Validates input, enforces honeypot + rate limiting + 10-minute `dedupe_hash` duplicate protection (`409`), persists to `contact_messages`, and runs SMTP notification best-effort (`201 Created` with `status: "saved"` and `id`).
    - `GET/PATCH/DELETE /api/v1/admin/contact-messages` and `GET/POST/PUT/DELETE /api/v1/admin/announcements`: Protected by `requireSuperAdmin` and logged to `admin_audit_log`.
    - `GET /api/v1/public/announcements`: Returns published announcements filtered by language.
  - **Website Form (`apps/web/src/components/ContactForm.tsx`):** Added `mobile_number` and `category` (`general`, `technical`, `feedback`, `collaboration`), required indicators (`*`), duplicate-submit handling (`409`), and strict DB-save confirmation.
  - **Admin Panel (`apps/admin/src/app/contact-messages/page.tsx`, `apps/admin/src/app/announcements/page.tsx`):** Full Contact Messages triage UI (search by name/email/mobile/subject, filter by status/read/date, pagination, mark read/unread, status updates `new` / `in_progress` / `resolved` / `spam`, internal admin notes, delete confirmation) and Announcements management UI.

---

## 2. Website Card & Grid Alignment Refinements
- **`apps/web/src/app/globals.css`**: Added equal-height flex card alignment inside `.grid` (`display: flex; flex-direction: column; height: 100%;`), `.card-footer-push`, and consistent `.card-media-16x9` aspect-ratio containers.
- **`apps/web/src/app/[lang]/advisories/page.tsx` & `apps/web/src/lib/publicApi.ts`**: Connected `fetchPublicAnnouncements(lang)` to display published platform announcements cleanly.

---

## 3. Idempotent Demo Data Seeder (`scripts/seed-demo-data.ts`)
- Deterministic UUIDv5 identifiers, reserved `.test` emails (`demo.farmer01@example.test` .. `demo.farmer10@example.test`), non-real `+919000000101` .. `+919000000110` phones, and `inference_meta.is_demo = true` provenance.
- **Dry-Run Verified Counts:**
  - **Farmers:** 10 fictional Maharashtra profiles
  - **Farms:** 10 (`area >= sum(plot.area)`)
  - **Plots:** 20
  - **Crops:** 20 (Sugarcane, Tomato, Grapes, Onion, Pomegranate, Maize, Cotton, Soybean, Turmeric, Groundnut, Chilli, Wheat)
  - **Scan Reports:** 20
  - **Farm Diary:** 20
  - **Expenses:** 20
  - **Follow-ups:** 10
  - **Disease Knowledge:** 15 Maharashtra crop conditions × 3 languages (`mr`, `hi`, `en`) = 45 rows
  - **Advisories:** 15 × 3 languages = 45 rows
  - **Blog Posts:** 10 topics × 3 languages = 30 rows
  - **Announcements:** 10 topics × 3 languages = 30 rows

---

## 4. Test & Build Results
- **Node API (`services/api-node`):** `npm run typecheck && npm test && npm run build` -> **16 test files, 66/66 tests passed** (includes `tests/contactAndDemoSeed.test.ts` and updated `tests/public.test.ts`).
- **Public Website (`apps/web`):** `npm run typecheck && npm run build` -> **0 errors**, 36 routes built cleanly.
- **Admin Panel (`apps/admin`):** `npm run typecheck && npm run build` -> **0 errors**, `/contact-messages` and `/announcements` built cleanly.
- **Demo Seed Dry-Run:** `npx tsx ../../scripts/seed-demo-data.ts --dry-run` -> verified exact counts with zero DB mutations.

---

## 5. Production Database Authorization Required
Per production safety rules, migration `0008_contact_messages_and_announcements.sql` and `scripts/seed-demo-data.ts --apply` have **not** been executed against the live production Supabase database. Once `0008` is applied in Supabase and `DEMO_SEED_CONFIRM=true` is authorized with `DEMO_FARMER_PASSWORD`, the 10 demo farmer accounts and all content rows can be provisioned safely without affecting genuine farmer data.
