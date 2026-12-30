# CropDoctor AI — Technology Stack Evaluation

> **Guiding constraint:** Free tiers and open-source tools wherever practical for a hackathon-ready MVP, while keeping core logic vendor-portable (PDF Sections 09 & 16).

| Layer | Selected Technology | Why Chosen | Free-Tier Limitations & Cautions | Alternatives Considered |
|---|---|---|---|---|
| **Android App** | Kotlin + Jetpack Compose + Room + WorkManager + CameraX | Native Android performance on mid/low-range phones; first-class offline SQLite (`Room`), reliable background retries (`WorkManager`), and camera control (`CameraX`). | Requires **JDK 17+** (not yet installed on this machine) and Android Studio/SDK CLI. Direct APK distribution avoids Play Store fee initially. | Flutter, React Native (heavier runtime / less direct CameraX & WorkManager integration). |
| **Public Website** | Next.js + TypeScript | Fast SSR/SSG for SEO (`sitemap.xml`, `robots.txt`, metadata, structured data), responsive mobile-first UI, easy i18n (`en`/`hi`/`mr`). | Vercel Hobby tier is for non-commercial prototype use; verify terms before public commercial launch. | Astro (great static SEO, less shared ecosystem with Admin). |
| **Admin Panel** | Next.js + TypeScript (separate `apps/admin`, routed to `/admin`) | Shares React/TS skills and design tokens with `apps/web` while keeping privileged routes logically isolated. | Never rely on client-side hiding; all privileged mutations must be validated on the backend server. | Dedicated React SPA (no SSR benefit for protected routes). |
| **Central Backend API** | FastAPI + Python 3.11 | Single clear REST API contract, automatic OpenAPI docs, Pydantic validation, seamless integration with Python ML/OpenCV ecosystem. | Render Free sleeps on inactivity (cold starts) and has ephemeral disk (never store uploads on local disk). | Next.js API routes (would split Python AI logic into a separate stack anyway). |
| **Database & Auth** | Supabase PostgreSQL + Supabase Auth | Relational UUID schema, native Row Level Security (RLS), built-in email/password JWT auth, zero-SMS-cost onboarding. | Free tier has database/storage/egress quotas and may pause after inactivity. | Neon + Keycloak / Clerk (more moving parts to configure). |
| **File Storage** | Supabase Storage | Integrated private buckets + short-lived signed URLs + public assets bucket in one free-tier project. | Compress scan images and keep thumbnails to protect storage/egress quota. | Cloudflare R2 (generous egress, requires extra credentials/setup). |
| **AI / ML** | PyTorch + MobileNet/EfficientNet + OpenCV (+ ONNX Runtime optional) | Open-source, well-supported transfer learning on PlantVillage/PlantDoc/FieldPlant; OpenCV handles blur/brightness quality checks. | Training compute & field-data generalization are bottlenecks; Python 3.11 recommended over 3.14 for wheel compatibility. | TensorFlow/Keras (similar capability; PyTorch preferred for prototyping & ONNX export). |
| **Maps** (Phase 2+) | OpenStreetMap + Leaflet | Zero API key cost; good for aggregated, privacy-safe district-level views. | Respect OSM tile usage policy; never display exact farmer coordinates publicly. | Mapbox (requires token and billing thresholds). |
| **Weather** (Phase 2+) | Open-Meteo | Free prototype access without paid API key. | Subject to non-commercial terms and attribution requirements; cache responses. | OpenWeatherMap (stricter key/rate limits). |
| **Notifications** (Phase 2+) | Firebase Cloud Messaging (FCM) | Free push notifications for Android follow-ups and alerts. | Needs server-side service-account JSON stored securely in backend env. | Local Android WorkManager reminders (offline-friendly fallback for follow-ups). |
| **Version Control** | Git + GitHub | Standard free hosting, branch protection, secret scanning, release tags. | Protect `.env` and credentials before pushing to any remote. | GitLab. |

## Environment Note (Observed During Phase 1 Inspection)

- **Python 3.11** is already installed at `/opt/homebrew/bin/python3.11` — prefer it (via `uv` or `venv`) over the default Python 3.14 for `services/backend` and `services/ai`.
- **Android SDK** is already present at `~/Library/Android/sdk` (`android-34` to `36.1`), but **JDK 17/21** and `ANDROID_HOME` environment configuration are still needed before Phase 2 Android builds.
- **Docker** is not installed; local database development can target a free remote Supabase project instead of local Supabase Docker containers.
