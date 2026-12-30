# Supabase Live Integration Validation Guide

Use this guide when you are ready to connect CropDoctor AI to a real **Supabase Free** project and run live backend integration tests.

> **Safety reminder:** Never commit `.env`, never paste real keys or passwords into chat logs, and never expose `SUPABASE_SERVICE_ROLE_KEY` in Android or browser bundles.

## Step 1 — Create a Supabase Project

1. Go to Supabase and create a free project (record the **Project Ref**, **Database Password**, **Project URL**, **anon public key**, and **service_role key**).
2. Also note the **JWT Secret** under **Project Settings → API → JWT Settings** (used for fast local HS256 verification).

## Step 2 — Fill Root `.env`

A root `.env` file has been copied from `.env.example` (gitignored). Fill in these values locally:

```env
SUPABASE_URL=https://<your-project-ref>.supabase.co
SUPABASE_ANON_KEY=<your-anon-key>
SUPABASE_SERVICE_ROLE_KEY=<your-server-only-service-role-key>
SUPABASE_JWT_SECRET=<your-supabase-jwt-secret>
DATABASE_URL=postgresql://postgres:<your-db-password>@db.<your-project-ref>.supabase.co:5432/postgres
```

*(Optionally, add `TEST_USER_EMAIL` and `TEST_USER_PASSWORD` for a disposable test farmer account when running live integration tests.)*

## Step 3 — Apply Migrations (Strictly in Order)

**Do NOT run these until you approve applying them to your project.**

In the **Supabase Dashboard → SQL Editor**, run each file in exact order:

1. `database/migrations/0001_initial_schema.sql`
2. `database/migrations/0002_rls_policies.sql`
3. `database/migrations/0003_storage_buckets.sql`

*(Optional draft seed, non-prescriptive, zero credentials:)*
4. `database/seeds/001_reference_knowledge.sql`

### Post-Migration SQL Sanity Check

Run this read-only query in Supabase SQL Editor to verify all 14 tables have RLS enabled and both storage buckets exist:

```sql
SELECT tablename, rowsecurity
FROM pg_tables
WHERE schemaname = 'public'
ORDER BY tablename;

SELECT id, public, file_size_limit
FROM storage.buckets
WHERE id IN ('crop-scans-private', 'public-assets');
```

Expected:
- All 14 tables show `rowsecurity = true`.
- `crop-scans-private` shows `public = false`.
- `public-assets` shows `public = true`.

## Step 4 — Create a Test Farmer Profile

Until an automatic `auth.users` signup trigger (`0004_profile_trigger.sql`) is approved and added, create a test user in **Authentication → Users** (email/password) and insert their matching profile row:

```sql
INSERT INTO public.profiles (id, full_name, preferred_language, role, is_active)
VALUES ('<auth-user-uuid>', 'Live Test Farmer', 'en', 'farmer', TRUE)
ON CONFLICT (id) DO NOTHING;
```

## Step 5 — Run Live Integration Tests

Once `.env` is filled and migrations are applied:

```bash
cd services/backend
.venv/bin/pytest tests/test_live_supabase.py -v
```

This tests real Supabase Auth sign-in, `/api/v1/health`, `/api/v1/auth/me`, `GET/PUT /api/v1/profile`, and full **Farm → Plot → Crop** CRUD + soft-delete cleanup.
