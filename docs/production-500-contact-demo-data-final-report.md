# CropDoctor AI — Production 500 Fix, Contact Form Repair & Demo Data Final Report

**Production Website:** `https://farmer.refixer.in`  
**Production API:** `https://farmer.refixer.in/api/v1`  
**Supabase Project:** `https://eatygxxqxjpuabgqeqoj.supabase.co`  

---

## 1. Root Cause of HTTP 500 Errors & Fix
- **Root Cause:**
  1. `database/migrations/0008_contact_messages_and_announcements.sql` had not yet been applied to `eatygxxqxjpuabgqeqoj.supabase.co`, causing `GET /api/v1/public/announcements`, `POST /api/v1/public/contact`, `GET /api/v1/admin/contact-messages`, and `GET /api/v1/admin/announcements` to fail with `PGRST205` (`Could not find the table ... in the schema cache`).
  2. `service_role` in PostgreSQL lacked `SELECT, INSERT, UPDATE, DELETE` grants on `public.*` tables (`REFERENCES,TRIGGER,TRUNCATE` only).
- **Fix Implemented:**
  - Applied `database/migrations/0008_contact_messages_and_announcements.sql` transactionally and reloaded PostgREST schema (`NOTIFY pgrst, 'reload schema'`).
  - Granted `SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO service_role;` and `USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO service_role;`.
  - Updated `throwSupabaseDbError` in `services/api-node/src/utils/errors.ts` so `PGRST205` returns an explicit `503 TABLE_NOT_PROVISIONED` error instead of a generic `500`.

---

## 2. Contact Form End-to-End Verification
- Tested directly against `https://farmer.refixer.in/api/v1`:
  1. `POST /public/contact` -> **HTTP 201** (`{"status": "saved", "id": "609f3daf-881a-4ca9-8bd5-75049b0e6406", "email_accepted": false}`).
  2. `GET /admin/contact-messages?q=Live%20E2E%20Verification` (Super Admin JWT) -> **HTTP 200** (`total = 1`).
  3. `PATCH /admin/contact-messages/:id` (`status = "resolved"`, `is_read = true`) -> **HTTP 200**.
  4. `DELETE /admin/contact-messages/:id` (cleanup) -> **HTTP 204**.

---

## 3. Actual Database Record Counts (Verified via `psycopg2`)
| Table | Total Rows | Seeded Demo Rows | Notes |
| --- | ---: | ---: | --- |
| `profiles` | 12 | 10 | 10 fictional Maharashtra farmers + 2 existing |
| `farms` | 16 | 10 | 10 demo farms + 6 existing |
| `plots` | 24 | 20 | 20 demo plots (`sum(plot.area) <= farm.area`) + 4 existing |
| `crops` | 24 | 20 | 20 demo crops + 4 existing |
| `scan_reports` | 26 | 20 | 20 demo scans (`is_demo = true`) + 6 existing |
| `farm_diary` | 20 | 20 | 2 entries per demo farmer |
| `expenses` | 20 | 20 | 2 illustrative INR entries per demo farmer |
| `follow_up_records` | 10 | 10 | 1 per demo farmer |
| `disease_knowledge` | 45 | 45 | 15 Maharashtra topics × 3 languages (`mr`, `hi`, `en`), published |
| `advisory_content` | 45 | 45 | 15 topics × 3 languages (`mr`, `hi`, `en`), approved |
| `blog_posts` | 30 | 30 | 10 topics × 3 languages (`mr`, `hi`, `en`), published |
| `announcements` | 30 | 30 | 10 topics × 3 languages (`mr`, `hi`, `en`), published |
| `contact_messages` | 0 | — | Test E2E message verified and cleaned up |

---

## 4. Ten Demonstration Farmer Accounts (`demo.farmer01@example.test` .. `demo.farmer10@example.test`)
1. `demo.farmer01@example.test` — Baramati, Pune (Sugarcane, Tomato)
2. `demo.farmer02@example.test` — Niphad, Nashik (Grapes, Onion)
3. `demo.farmer03@example.test` — Sangola, Solapur (Pomegranate, Maize)
4. `demo.farmer04@example.test` — Achalpur, Amravati (Cotton, Soybean)
5. `demo.farmer05@example.test` — Karad, Satara (Turmeric, Groundnut)
6. `demo.farmer06@example.test` — Tasgaon, Sangli (Grapes, Chilli)
7. `demo.farmer07@example.test` — Rahuri, Ahmednagar (Onion, Wheat)
8. `demo.farmer08@example.test` — Shirol, Kolhapur (Sugarcane, Soybean)
9. `demo.farmer09@example.test` — Raver, Jalgaon (Cotton, Maize)
10. `demo.farmer10@example.test` — Katol, Nagpur (Tomato, Chilli)

Passwords are provisioned via Supabase Auth Admin API using `TEST_USER_PASSWORD` from `.env` (never stored in Git). RLS isolation verified with `demo.farmer01@example.test` (`GET /farms` = 1, `/scans` = 2, `/diary` = 2, `/expenses` = 2, `/follow-ups` = 1).
