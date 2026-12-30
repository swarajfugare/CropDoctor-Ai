# Coding Standards & Engineering Rules

## General Principles

1. **One source of truth:** Keep schema migrations in `database/migrations/`, API specs in `docs/api/`, and translation keys consistent across Android, Web, and Admin.
2. **Honest implementations:** Never fake AI results, live weather, or unbuilt integrations. Label any development adapter clearly.
3. **Zero hardcoded secrets:** Read all keys, URLs, and passwords from environment variables.
4. **Small, verifiable milestones:** Complete one thin vertical slice and test it before adding breadth.

## Language & i18n

- English (`en`) is the source language for keys, database enums, API field names, and code comments.
- User-facing strings must live in translation files for `en`, `hi`, and `mr` — never hardcoded in UI components.
- Test Marathi and Hindi layouts for text wrapping, font rendering, and overflow.

## Python (`services/backend`, `services/ai`)

- Target **Python 3.11**.
- Use type hints and Pydantic v2 models for all request/response contracts.
- Format & lint with `ruff` (to be configured in Phase 2).
- Never catch and swallow exceptions silently; return structured error responses without leaking stack traces or secrets.

## TypeScript / Next.js (`apps/web`, `apps/admin`)

- Strict TypeScript mode (`strict: true`).
- Only `NEXT_PUBLIC_*` variables may reach client components. **Never** prefix `SUPABASE_SERVICE_ROLE_KEY` or admin secrets with `NEXT_PUBLIC_`.
- Always enforce admin authorization on the backend API — hiding UI links is not security.

## Android / Kotlin (`apps/android`)

- Kotlin + Jetpack Compose + Material 3 + Room + WorkManager + CameraX.
- Store only `SUPABASE_ANON_KEY` (and backend base URL) in build configs — never service-role keys.
- Use client-generated UUIDs for offline records and display explicit sync states (`Saved on device`, `Waiting to upload`, `Uploading`, `Synced`, `Failed`).

## Database / SQL (`database/`)

- Use UUID primary keys, `TIMESTAMPTZ` in UTC, `created_at`/`updated_at`, and explicit `CHECK` constraints.
- Every table in `public` must ship with RLS policies in the same milestone.
- Name migrations sequentially: `0001_initial_schema.sql`, `0002_rls_policies.sql`, etc.
