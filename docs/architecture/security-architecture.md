# CropDoctor AI — Security, Privacy & Trust Architecture

> **Source of truth:** `CropDoctor_AI_Complete_Project_Plan.pdf` (Sections 05, 08, 11, 12, 17).

## 1. Authentication & Role Model

- **Provider:** Supabase Auth using **email/password** for the zero-SMS-cost prototype (no unapproved/paid SMS OTP providers). Phone number is stored only as an optional contact attribute in `profiles`.
- **No passwords in app tables:** Passwords are managed exclusively by Supabase Auth (`auth.users`). `public.profiles.id` references `auth.users(id)`.
- **Initial roles:** Two roles only for MVP:
  - `farmer` (default assigned on signup)
  - `super_admin` (single Super Admin role seeded server-side via environment variables — never self-assignable through client APIs)
- **Privilege escalation prevention:** RLS policies prevent users from updating their own `role` or `is_active` columns. Server-side admin checks verify the caller's role in the database/JWT before executing any privileged action.

## 2. Authentication & Authorization Flow

```mermaid
sequenceDiagram
    actor User as Farmer / Super Admin
    participant Client as Android / Admin Web
    participant Auth as Supabase Auth
    participant API as FastAPI Backend
    participant DB as PostgreSQL (RLS)

    User->>Client: Sign in (email + password)
    Client->>Auth: Authenticate
    Auth-->>Client: Access JWT + Refresh Token
    Client->>API: API request + Authorization: Bearer <JWT>
    API->>Auth: Validate JWT signature & expiry
    API->>DB: Load profile (role, is_active)
    alt Account deactivated
        API-->>Client: 403 Forbidden
    else Admin endpoint requested
        API->>API: Verify role == 'super_admin' (server-side)
        alt Not super_admin
            API-->>Client: 403 Forbidden
        else Authorized
            API->>DB: Execute action + append admin_audit_log
            API-->>Client: 200 OK
        end
    else Farmer endpoint requested
        API->>DB: Execute scoped query (owner_id = auth.uid())
        DB-->>API: Row Level Security enforced
        API-->>Client: 200 OK
    end
```

## 3. Secrets & Environment Hygiene

| Secret / Credential | Allowed Locations | NEVER Allowed In |
|---|---|---|
| `SUPABASE_ANON_KEY` | Android, Web, Admin, Backend (safe only with RLS enabled) | Disabling RLS |
| `SUPABASE_SERVICE_ROLE_KEY` | Backend API (`services/backend`), one-time admin bootstrap scripts | Android APK, Next.js `NEXT_PUBLIC_*`, browser bundles, Git |
| `DATABASE_URL` (password) | Backend API, migration runner | Client apps, Git |
| `SUPER_ADMIN_PASSWORD` | Secure server-side env during bootstrap | Hardcoded seeds, client apps, Git |
| `GOOGLE_APPLICATION_CREDENTIALS` | Backend API only (Phase 2 FCM) | Client apps, Git |

`.gitignore` excludes `.env`, `.env.*`, `*.pem`, `*.key`, `*.jks`, `*.keystore`, `key.properties`, `google-services.json`, and `service-account*.json`.

## 4. Row Level Security (RLS) Strategy

RLS is implemented in `database/migrations/0002_rls_policies.sql`:
- **Default deny:** `ALTER TABLE ... ENABLE ROW LEVEL SECURITY;` on every application table in `public`.
- **Helper function:** `public.is_super_admin()` (marked `SECURITY DEFINER`, fixed `search_path`) checks `profiles.role = 'super_admin'` and `is_active = true` for `auth.uid()`.
- **Farmer isolation:** Every farmer-owned table (`farms`, `plots`, `crops`, `scan_reports`, `follow_up_records`, `farm_diary`, `expenses`, `sync_queue`) enforces `owner_id = auth.uid()` on `SELECT`, `INSERT`, `UPDATE`, and `DELETE`.
- **Immutable audit log:** `admin_audit_log` is readable and insertable only by `super_admin` (no `UPDATE` or `DELETE` policy for normal sessions).
- **Public read-only content:** Anonymous and authenticated visitors can read only `is_published = true` (`disease_knowledge`), `review_status = 'approved'` (`advisory_content`), and `status = 'published'` (`blog_posts`).

## 5. File Storage & Upload Security

- **Private scan bucket (`crop-scans-private`):** Leaf scan images and follow-up photos are stored under `<owner_id>/<scan_id>.<ext>` and are **never publicly readable**. Access is granted only through **short-lived signed URLs** issued by the backend after verifying ownership or Super Admin role.
- **Public assets bucket (`public-assets`):** Used only for reviewed blog cover images and educational knowledge visuals.
- **Upload validation:** Enforce `MAX_UPLOAD_SIZE_MB=5`, strict MIME/magic-byte validation (`image/jpeg`, `image/png`, `image/webp`), image dimension sanity checks, and EXIF stripping on server ingest where feasible to remove embedded GPS coordinates.

## 6. Privacy & Location Protection

- Store only `village`, `district`, `state`, and `approximate_location` — never require exact GPS coordinates for core MVP workflows.
- Any future outbreak map (Phase 2+) must aggregate moderated reports at regional/district level and **never expose exact farmer coordinates**.
- Provide clear in-app/website explanations of what image and location data is collected, retention expectations, and a path for data export and deletion requests.
- Display AI limitations, source links, review dates, and an agricultural disclaimer adjacent to every advisory result.
