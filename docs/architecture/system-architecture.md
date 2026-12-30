# CropDoctor AI — System Architecture

> **Source of truth:** `CropDoctor_AI_Complete_Project_Plan.pdf` (Sections 01, 08, 09, 10, 12, 13, 14).
> **Phase 1 status:** Architecture baseline only. No runtime application modules are deployed yet.

## 1. Monorepo Layout Rationale

```text
CropDoctor-AI/
├── apps/
│   ├── android/          # Farmer Android app (Kotlin + Jetpack Compose)
│   ├── web/              # Public website (Next.js + TypeScript)
│   └── admin/            # Super Admin panel (Next.js + TypeScript; served at /admin in deployment)
├── services/
│   ├── backend/          # Central REST API (FastAPI + Python 3.11)
│   └── ai/               # Crop disease ML training & inference service (PyTorch + OpenCV)
├── database/
│   ├── migrations/       # Version-controlled PostgreSQL schema & RLS migrations
│   └── seeds/            # Idempotent development/reference seed scripts
├── docs/
│   ├── architecture/     # System, ERD, security, and tech-stack documentation
│   ├── api/              # REST API contract and endpoint specifications
│   └── guides/           # Setup, database, coding standards, and roadmap guides
└── scripts/              # Local validation & developer helper scripts
```

**Why this structure?**
- Matches the three distinct product surfaces (`android`, `web`, `admin`) and two backend services (`backend`, `ai`) so each can be built, tested, and deployed independently.
- Keeps the database schema and RLS policies in `database/migrations/` as a single source of truth shared across all clients.
- Avoids coupling core business logic to a single hosting vendor (free-tier portability per PDF Section 09 & 16).
- `apps/admin` is kept logically separate from `apps/web` for security boundaries; in production it can be routed under `/admin` or a dedicated subdomain.

---

## 2. Overall System Architecture

```mermaid
flowchart TB
    subgraph Clients["Client Layer"]
        Android["Android App\n(Kotlin, Compose, Room, WorkManager, CameraX)"]
        Web["Public Website\n(Next.js, TypeScript, SEO, i18n)"]
        Admin["Admin Panel (/admin)\n(Next.js, TypeScript, Server Auth)"]
    end

    subgraph Edge["HTTPS & Auth"]
        Auth["Supabase Auth\n(Email/Password JWT)"]
    end

    subgraph Core["Application Layer"]
        API["Central Backend API\n(FastAPI, Python 3.11)\nAuthZ • Validation • Rate Limits • Orchestration"]
        AI["AI Inference Service\n(PyTorch / ONNX Runtime + OpenCV)\nQuality Check • Classification • Abstention"]
    end

    subgraph Data["Data & Storage Layer"]
        DB[("Supabase PostgreSQL\nRLS Enabled")]
        Storage[("Supabase Storage\nPrivate Scan Bucket\nPublic Assets Bucket")]
    end

    subgraph External["Optional Free-Tier Integrations (Phase 2+)"]
        Weather["Open-Meteo API\n(Attributed Weather)"]
        FCM["Firebase Cloud Messaging\n(Push Notifications)"]
        OSM["OpenStreetMap / Leaflet\n(Aggregated Maps)"]
    end

    Android -->|"HTTPS + Bearer JWT"| API
    Web -->|"HTTPS (Public Read)"| API
    Admin -->|"HTTPS + Super Admin JWT"| API

    Android -.->|"Sign-in / Refresh"| Auth
    Admin -.->|"Sign-in / Refresh"| Auth
    API -->|"Verify JWT / Claims"| Auth

    API -->|"SQL / RLS Context"| DB
    API -->|"Upload & Signed URLs"| Storage
    API -->|"Internal HTTP (Preprocessing + Inference)"| AI

    API -.->|"Cached Queries"| Weather
    API -.->|"Alerts / Follow-ups"| FCM
    Web -.->|"Public Map Tiles"| OSM
```

---

## 3. Application Data Flow (Typical Crop Scan)

The Digital Farm Health Record ties every scan to a farmer's `farm`, `plot`, and `crop` so CropDoctor AI provides longitudinal crop-health tracking rather than isolated predictions.

```mermaid
sequenceDiagram
    actor Farmer
    participant App as Android App (Room + WorkManager)
    participant API as Backend API (FastAPI)
    participant Storage as Supabase Storage (Private)
    participant AI as AI Service (OpenCV + PyTorch)
    participant DB as PostgreSQL (Supabase)

    Farmer->>App: Select farm, plot, crop & capture/pick leaf image
    App->>App: Basic client checks (type, size, blur hint) & compress image
    alt Offline
        App->>App: Save record & image locally ("Waiting to upload")
        App-->>Farmer: Show offline queued status
    else Online
        App->>API: POST /api/v1/scans (multipart + client_record_id + JWT)
        API->>DB: Verify JWT & ownership of farm_id / plot_id / crop_id
        API->>DB: Check idempotency via client_record_id
        API->>Storage: Store image in private bucket (crop-scans-private)
        API->>AI: Send image for quality check & classification
        AI-->>API: {predicted_issue, confidence, quality_flags, model_version, is_low_confidence}
        alt confidence < threshold or poor quality or unsupported crop
            API->>API: Route outcome to "unable_to_identify_reliably"
        else confident prediction
            API->>DB: Lookup reviewed disease_knowledge + advisory_content (en/hi/mr)
        end
        API->>DB: Insert scan_reports row (with model_version & review_status)
        API-->>App: Return scan report, short-lived signed image URL & reviewed guidance
        App->>App: Update local Room cache ("Synced")
        App-->>Farmer: Display prediction, confidence, limitations & guidance
    end
```

---

## 4. Backend API Architecture

The FastAPI backend (`services/backend/`) is the **single API contract** for Android, Website, and Admin.

```mermaid
flowchart LR
    Req["HTTP Request"] --> MW["Middleware\nCORS • Rate Limit • Request ID"]
    MW --> AuthDep["Auth Dependency\nVerify Supabase JWT & Role"]
    AuthDep --> Router["Versioned Routers (/api/v1/*)"]
    Router --> Service["Domain Services\nFarms • Scans • Knowledge • Admin • Sync"]
    Service --> Repo["Data Access Adapters\nSupabase / PostgreSQL • Storage"]
    Service --> AIAdapter["AI Inference Adapter\n(HTTP Client or Dev Adapter)"]
    Repo --> Out["Typed Pydantic Response\n(Never exposes secrets)"]
```

Planned domain router groups:
- `/api/v1/health` — liveness & dependency readiness (no secrets exposed).
- `/api/v1/profile` — farmer profile, language preference (`en`/`hi`/`mr`), account data export/deletion request.
- `/api/v1/farms`, `/api/v1/plots`, `/api/v1/crops` — Digital Farm Health Record CRUD with strict owner scoping.
- `/api/v1/scans`, `/api/v1/follow-ups`, `/api/v1/feedback` — scan submission, history filtering, follow-up timeline, user feedback.
- `/api/v1/diary`, `/api/v1/expenses` — Phase 2 farming diary and expense entries.
- `/api/v1/sync` — idempotent batch sync endpoint for queued offline records and images.
- `/api/v1/knowledge`, `/api/v1/blog` — public read-only disease knowledge, reviewed advisories, and published blog posts.
- `/api/v1/admin/*` — server-verified Super Admin endpoints (dashboard stats, farmer lookup, scan review, knowledge CRUD, blog CMS, audit log).

---

## 5. AI Inference Integration Architecture

The AI service (`services/ai/`) is separated from the backend API so heavy ML dependencies (`torch`, `onnxruntime`, `opencv-python`) can scale or run on different hardware without bloating API deploys.

**Safety and scientific guardrails (PDF Section 08):**
1. **Screening, not diagnosis:** Classifier confidence is *not* the calibrated probability that a plant truly has the disease.
2. **Abstention path:** Images failing quality checks (blur, darkness, invalid type, oversized, non-leaf) or falling below `AI_CONFIDENCE_THRESHOLD` return `unable_to_identify_reliably`.
3. **No severity guessing:** Simple classification models must not output disease severity percentages.
4. **No generated chemical dosages:** Guidance is strictly mapped to reviewed `disease_knowledge` and `advisory_content` records curated with source URLs and review dates.
5. **Reproducibility:** Every `scan_reports` row records `model_version` and raw top prediction metadata.
6. **Honest development adapter:** Until a real baseline model is trained on licensed datasets (e.g., PlantVillage + PlantDoc/FieldPlant), `AI_USE_DEV_ADAPTER=true` must return clearly labeled adapter responses — never fake "live AI" results.

---

## 6. Offline Synchronization Architecture (Android)

Per PDF Section 13, initial offline support means **local record entry + queued scan uploads** (not on-device ML inference).

```mermaid
stateDiagram-v2
    [*] --> SavedOnDevice: Farmer creates/edits record or captures image offline
    SavedOnDevice --> WaitingToUpload: Enqueued in Room sync_queue
    WaitingToUpload --> Uploading: WorkManager detects network connectivity
    Uploading --> Synced: API returns 200/201 (idempotent client_record_id)
    Uploading --> Failed: Timeout / 5xx / validation error (increment retry_count)
    Failed --> WaitingToUpload: Backoff retry or manual retry
    Failed --> [*]: Farmer discards failed queued item
    Synced --> [*]
```

**Conflict & reliability rules:**
- **Stable client-generated UUIDs (`local_record_id`)** prevent duplicate inserts when retries happen over flaky rural networks.
- **Idempotency:** Backend checks `(owner_id, local_record_id)` before inserting synced records or scans.
- **Conflict resolution:** Server `updated_at` timestamps + explicit field-level merge policy (never silently overwrite important farmer notes or scan reports).
- **Visibility:** UI displays clear states: `Saved on device`, `Waiting to upload`, `Uploading`, `Synced`, and `Failed`.
- **Storage hygiene:** Images are compressed before queuing; failed items can be manually retried or removed.

---

## 7. Multilingual Architecture (`en`, `hi`, `mr`)

- **Source language:** English (`en`) is used for content keys, enum values, and developer labels.
- **Supported farmer locales:** English (`en`), Hindi (`hi`), Marathi (`mr`).
- **UI translations:** Stored in separate resource files per platform (Android `values`, `values-hi`, `values-mr`; Web/Admin i18n message JSONs) — never hardcoded inside components.
- **Database content:** `disease_knowledge`, `advisory_content`, and `blog_posts` store explicit `language` columns (`en` | `hi` | `mr`) so reviewed Marathi and Hindi advisories remain consistent across Android and Web.
