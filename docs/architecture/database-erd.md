# CropDoctor AI — Database Relationship Diagram (ERD)

This ERD documents the 14 core PostgreSQL entities defined in `CropDoctor_AI_Complete_Project_Plan.pdf` (Section 11) and implemented in `database/migrations/0001_initial_schema.sql`.

```mermaid
erDiagram
    AUTH_USERS ||--|| PROFILES : "1:1 id"
    PROFILES ||--o{ FARMS : "owns"
    FARMS ||--o{ PLOTS : "contains"
    PLOTS ||--o{ CROPS : "grows"

    PROFILES ||--o{ SCAN_REPORTS : "owns"
    FARMS ||--o{ SCAN_REPORTS : "scopes"
    PLOTS ||--o{ SCAN_REPORTS : "scopes"
    CROPS ||--o{ SCAN_REPORTS : "tracks"

    SCAN_REPORTS ||--o{ SCAN_FEEDBACK : "receives"
    PROFILES ||--o{ SCAN_FEEDBACK : "submits"

    CROPS ||--o{ FOLLOW_UP_RECORDS : "tracks"
    SCAN_REPORTS ||--o{ FOLLOW_UP_RECORDS : "links"

    DISEASE_KNOWLEDGE ||--o{ ADVISORY_CONTENT : "has"
    DISEASE_KNOWLEDGE ||--o{ SCAN_REPORTS : "mapped_to (optional)"

    PROFILES ||--o{ FARM_DIARY : "owns"
    FARMS ||--o{ FARM_DIARY : "logs"
    PLOTS ||--o{ FARM_DIARY : "logs"
    CROPS ||--o{ FARM_DIARY : "logs"

    PROFILES ||--o{ EXPENSES : "owns"
    FARMS ||--o{ EXPENSES : "incurs"
    CROPS ||--o{ EXPENSES : "incurs"

    PROFILES ||--o{ SYNC_QUEUE : "queues"
    PROFILES ||--o{ ADMIN_AUDIT_LOG : "performs (admin)"

    PROFILES {
        uuid id PK "References auth.users(id)"
        text full_name
        text phone
        text preferred_language "en | hi | mr"
        text role "farmer | super_admin"
        text district
        text state
        boolean is_active
        timestamptz created_at
        timestamptz updated_at
    }

    FARMS {
        uuid id PK
        uuid owner_id FK
        text name
        text village
        text district
        text state
        text approximate_location
        numeric area
        text area_unit
        timestamptz created_at
        timestamptz updated_at
    }

    PLOTS {
        uuid id PK
        uuid farm_id FK
        uuid owner_id FK "Denormalized for fast RLS"
        text name
        numeric area
        text area_unit
        text soil_type
        text irrigation_type
        timestamptz created_at
        timestamptz updated_at
    }

    CROPS {
        uuid id PK
        uuid plot_id FK
        uuid owner_id FK "Denormalized for fast RLS"
        text crop_name
        text variety
        date sowing_date
        text current_stage
        text status
        timestamptz created_at
        timestamptz updated_at
    }

    SCAN_REPORTS {
        uuid id PK
        uuid owner_id FK
        uuid farm_id FK
        uuid plot_id FK
        uuid crop_id FK
        uuid disease_id FK "Nullable (unknown/low-confidence)"
        uuid client_record_id "Idempotency key"
        text image_path "Private storage path"
        text predicted_issue
        numeric confidence "0.0 - 1.0"
        text model_version
        text review_status
        text farmer_notes
        text admin_notes
        timestamptz created_at
        timestamptz updated_at
    }

    SCAN_FEEDBACK {
        uuid id PK
        uuid scan_id FK
        uuid user_id FK
        text feedback_type
        text comment
        timestamptz created_at
    }

    FOLLOW_UP_RECORDS {
        uuid id PK
        uuid owner_id FK
        uuid crop_id FK
        uuid scan_id FK
        text image_path
        text notes
        text observed_status
        timestamptz created_at
        timestamptz updated_at
    }

    DISEASE_KNOWLEDGE {
        uuid id PK
        text crop_name
        text disease_name
        text symptoms
        text prevention
        text advisory
        text source_url
        text reviewed_by
        timestamptz reviewed_at
        text language "en | hi | mr"
        boolean is_published
        timestamptz created_at
        timestamptz updated_at
    }

    ADVISORY_CONTENT {
        uuid id PK
        uuid disease_id FK
        text language "en | hi | mr"
        text title
        text content
        text safety_note
        text region
        text review_status
        timestamptz created_at
        timestamptz updated_at
    }

    FARM_DIARY {
        uuid id PK
        uuid owner_id FK
        uuid farm_id FK
        uuid plot_id FK
        uuid crop_id FK
        text activity_type
        text notes
        date activity_date
        timestamptz created_at
        timestamptz updated_at
    }

    EXPENSES {
        uuid id PK
        uuid owner_id FK
        uuid farm_id FK
        uuid crop_id FK
        text category
        numeric amount
        text currency
        date expense_date
        text notes
        timestamptz created_at
        timestamptz updated_at
    }

    SYNC_QUEUE {
        uuid id PK
        uuid owner_id FK
        uuid local_record_id
        text record_type
        jsonb payload
        text status
        integer retry_count
        text last_error
        timestamptz created_at
        timestamptz updated_at
    }

    BLOG_POSTS {
        uuid id PK
        text slug
        text language "en | hi | mr"
        text title
        text summary
        text body
        text cover_image
        text status
        timestamptz published_at
        text seo_title
        text meta_description
        timestamptz created_at
        timestamptz updated_at
    }

    ADMIN_AUDIT_LOG {
        uuid id PK
        uuid admin_id FK
        text action
        text target_type
        uuid target_id
        jsonb metadata
        timestamptz created_at
    }
```

## Ownership & Access-Control Summary

| Table | Farmer Access | Public / Anon Access | Super Admin Access |
|---|---|---|---|
| `profiles` | Read/update own row (cannot escalate `role`) | None | Read/manage all (server-verified) |
| `farms`, `plots`, `crops` | CRUD own rows only | None | Read/lookup all |
| `scan_reports` | Create/read/update own notes; cannot set `admin_notes` | None | Read/review all |
| `scan_feedback` | Create/read own feedback | None | Read all |
| `follow_up_records` | CRUD own records | None | Read all |
| `farm_diary`, `expenses` | CRUD own records | None | Read all (support/audit) |
| `sync_queue` | CRUD own queue items | None | Read all (diagnostics) |
| `disease_knowledge` | Read published entries | Read published entries | Full CRUD |
| `advisory_content` | Read `approved` entries | Read `approved` entries | Full CRUD |
| `blog_posts` | Read `published` posts | Read `published` posts | Full CRUD |
| `admin_audit_log` | None | None | Read + insert (append-only) |
