# Database Setup Guide

CropDoctor AI uses **Supabase PostgreSQL** with **Supabase Auth** and **Supabase Storage**.

## Migration Files

Run migrations strictly in order:

1. `database/migrations/0001_initial_schema.sql` — All 14 core tables, UUID keys, constraints, indexes, and `updated_at` triggers.
2. `database/migrations/0002_rls_policies.sql` — `is_super_admin()` helper, role-escalation protection trigger, and RLS policies on every table.
3. `database/migrations/0003_storage_buckets.sql` — `crop-scans-private` and `public-assets` buckets plus storage object RLS policies.

Optional reference seed (draft-only, non-prescriptive, zero credentials):
- `database/seeds/001_reference_knowledge.sql`

## Option A — Remote Supabase Free Project (Recommended Without Docker)

1. Create a free project at Supabase.
2. Copy the project URL, `anon` key, and server-only `service_role` key into your local `.env` (never commit `.env`).
3. Apply `0001_initial_schema.sql`, `0002_rls_policies.sql`, and `0003_storage_buckets.sql` in order via the **Supabase SQL Editor** (or via `psql "$DATABASE_URL" -f ...` if `psql` is installed).
4. Optionally run `database/seeds/001_reference_knowledge.sql`.
5. Verify in **Authentication → Policies** that RLS shows **Enabled** for all 14 tables in `public`.

## Option B — Local Supabase via CLI (Requires Docker Desktop)

Once Docker Desktop is installed, you can initialize a Supabase workspace config (`supabase init`), symlink or copy `database/migrations/*.sql` into `supabase/migrations/`, and run:

```bash
supabase start
supabase db reset
```

## Super Admin Bootstrap

Never hardcode Super Admin passwords in SQL seed files. After creating the single Super Admin user in Supabase Auth (using `SUPER_ADMIN_EMAIL` and `SUPER_ADMIN_PASSWORD` from server-side environment variables), promote their profile server-side:

```sql
-- Run ONLY in a privileged server/SQL Editor session
UPDATE public.profiles
SET role = 'super_admin'
WHERE id = '<auth-user-uuid>';
```

## Backup & Safety Practices

- Back up the database before applying schema changes in shared/demo environments.
- Never disable RLS to work around a query error; fix the policy or ownership scoping instead.
- Free-tier Supabase projects may pause after inactivity — keep SQL migrations and seed scripts version-controlled so the database is reproducible anytime.
