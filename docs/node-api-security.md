# CropDoctor AI — Node.js API Security Architecture

## Authentication & Authorization
- **HS256:** Verified locally with `jose` (`SUPABASE_JWT_SECRET`, `audience: authenticated`, `exp` & `iss` checked).
- **ES256 / Asymmetric:** Verified remotely via Supabase Auth `/auth/v1/user`.
- **Owner Isolation:** `owner_id` is ALWAYS derived from the verified JWT `sub` claim; strict Zod schemas reject client-supplied `owner_id`.
- **Super Admin Guard:** `ensureSuperAdmin` checks `profiles.role === 'super_admin'` and `profiles.is_active === true`.

## Supabase Access Strategy (RLS First)
- All profile and farm CRUD operations use `createUserSupabaseClient(cfg, accessToken)` forwarding the caller's verified JWT so PostgreSQL **Row Level Security (RLS)** stays enforced.
- `SUPABASE_SERVICE_ROLE_KEY` is isolated in `createServiceStorageClient(cfg)` strictly for future trusted private storage signed URLs — never used to bypass RLS on farmer CRUD.

## Secret & Error Hygiene
- Fastify Pino logger redacts `req.headers.authorization`, `req.headers.apikey`, `*.password`, and `*.token`.
- `GEMINI_API_KEY` and `SUPABASE_SERVICE_ROLE_KEY` are server-side only.
- Errors return `{ "error": { "code", "message", "request_id" } }` with zero stack traces.
