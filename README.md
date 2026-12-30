# CropDoctor AI

A multilingual, offline-aware agricultural intelligence ecosystem built around the **Digital Farm Health Record** — helping farmers track farms, plots, crops, AI-assisted crop issue screening, reviewed advisory guidance, and crop-health progress over time.

> **Source of truth:** [`CropDoctor_AI_Complete_Project_Plan.pdf`](./CropDoctor_AI_Complete_Project_Plan.pdf)
> **Current Status:** **Phase 6.7 — Contact Form Backend & Website Operations complete** (provider-based SMTP `EmailService`, `POST /api/v1/public/contact` with validation, honeypot spam protection, rate limiting, honest `503` unconfigured handling, wired across `/mr/contact`, `/hi/contact`, and `/en/contact`; awaiting review).

## Ecosystem Platforms

- **Android App** (`apps/android/`) — Kotlin, Jetpack Compose, Room, WorkManager, CameraX
- **Public Website** (`apps/web/`) — Next.js + TypeScript (SEO, knowledge library, blog, APK download)
- **Admin Panel** (`apps/admin/`) — Next.js + TypeScript (protected `/admin`, single Super Admin role)
- **Central Backend API** (`services/backend/`) — FastAPI + Python 3.11
- **AI / ML Service** (`services/ai/`) — PyTorch (MobileNet/EfficientNet) + OpenCV (+ optional ONNX Runtime)
- **Database & Auth** (`database/`) — Supabase PostgreSQL with Row Level Security (RLS) + Supabase Auth & Storage

**Supported Languages:** English (`en`), Hindi (`hi`), Marathi (`mr`).

## Repository Structure

```text
CropDoctor-AI/
├── apps/
│   ├── android/          # Farmer Android app (Phase 2+)
│   ├── web/              # Public website (Phase 6+)
│   └── admin/            # Super Admin panel (Phase 5+)
├── services/
│   ├── backend/          # FastAPI central backend (Phase 2+)
│   └── ai/               # Disease screening ML service (Phase 3+)
├── database/
│   ├── migrations/       # Version-controlled SQL schema, RLS & storage migrations
│   └── seeds/            # Idempotent non-secret reference seed data
├── docs/
│   ├── architecture/     # System architecture, ERD, security & tech-stack docs
│   ├── api/              # REST API contract documentation
│   └── guides/           # Setup, database, coding standards & roadmap guides
├── scripts/              # Foundation validation & developer scripts
├── .env.example          # Environment variable template (never commit .env)
├── .gitignore
├── CropDoctor_AI_Complete_Project_Plan.pdf
└── README.md
```

## Documentation Index

- **Architecture**
  - [System Architecture](docs/architecture/system-architecture.md)
  - [Database ERD & Access Matrix](docs/architecture/database-erd.md)
  - [Security, Privacy & Trust](docs/architecture/security-architecture.md)
  - [Technology Stack Evaluation](docs/architecture/tech-stack-evaluation.md)
- **Guides**
  - [Development Setup Guide](docs/guides/development-setup.md)
  - [Database Setup Guide](docs/guides/database-setup.md)
  - [Coding Standards](docs/guides/coding-standards.md)
  - [Development Roadmap](docs/guides/development-roadmap.md)
- **API**
  - [API Contract & Structure](docs/api/README.md)

## Quick Verification

```bash
# Phase 1 foundation check
python3 scripts/validate_foundation.py

# Phase 2 backend tests (mocked in-memory repositories; no live Supabase needed)
cd services/backend && .venv/bin/pytest -v

# Run backend API locally (Swagger UI at http://127.0.0.1:8000/docs)
cd services/backend && .venv/bin/uvicorn app.main:app --reload --port 8000
```

## Important Safety & Honesty Rules

- **AI screening is not a guaranteed diagnosis.** Confidence scores are not calibrated disease probabilities.
- **No unverified chemical dosages.** Treatment guidance comes only from reviewed, source-backed knowledge records.
- **No hardcoded secrets.** Never commit `.env` files or expose `SUPABASE_SERVICE_ROLE_KEY` in Android or browser bundles.
