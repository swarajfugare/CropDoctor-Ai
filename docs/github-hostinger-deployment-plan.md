# CropDoctor AI — GitHub + Hostinger Business Deployment Plan

## 1. Architecture Overview
- **Source of truth:** `https://github.com/swarajfugare/CropDoctor-Ai` (`main` branch)
- **Database, Auth & Private Storage:** Existing Supabase project (PostgreSQL + RLS + `crop-scans-private`)
- **Public Website (`apps/web`):** Hostinger Business Web Hosting (Managed Node.js / Next.js Web App)
- **Super Admin Panel (`apps/admin`):** Hostinger Business Web Hosting (Separate Managed Node.js / Next.js Web App, or subdomain `admin.<domain>`)
- **Backend API + AI Inference (`services/backend` + `services/ai`):** Separate Linux VPS (e.g., Hostinger KVM 1/2 VPS or equivalent) running Uvicorn + Nginx + HTTPS — **not** supported on shared Hostinger Business Web Hosting.

## 2. Why Backend & AI Require a VPS
Official Hostinger documentation specifies that Python backends (FastAPI/Uvicorn) and native ML dependencies (PyTorch, OpenCV, NumPy) require root access, custom Python wheels, and persistent process management, which are available only on VPS hosting.

### Estimated Minimum VPS Sizing
- **CPU:** 1–2 vCPU (2 vCPU recommended for PyTorch inference latency)
- **RAM:** 2 GB minimum (4 GB recommended so `torch` + `torchvision` + `mobilenetv3-small-v1` + FastAPI run comfortably without OOM)
- **Storage:** 20 GB SSD (`best_model.pt` + `model_metadata.json` is `6.9 MB`; Python `.venv` with CPU-only PyTorch/OpenCV is ~1.5–2.5 GB)

## 3. Domain & DNS Plan (Once Custom Domain Is Purchased)
| Subdomain / Host | Target | Notes |
|---|---|---|
| `your-domain.com` & `www.your-domain.com` | Hostinger Business Web App 1 (`apps/web`) | Marathi default (`/mr/`), SSL enabled |
| `admin.your-domain.com` | Hostinger Business Web App 2 (`apps/admin`) | Super Admin Panel, SSL enabled |
| `api.your-domain.com` | Backend VPS IP (`A` record) | Nginx + Let's Encrypt HTTPS → `127.0.0.1:8000` |

## 4. Estimated Additional Monthly Cost
- **Hostinger Business Web Hosting:** Already covered (12-month subscription).
- **Custom Domain (`.com` / `.in`):** ~\$8–\$15 / year (often 1st year included free with annual Hostinger plan).
- **Backend + AI VPS (or container host):** ~\$4–\$7 / month (e.g., Hostinger KVM 1 with 4 GB RAM / 50 GB NVMe).
- **Supabase:** Free tier (upgrade only if storage/bandwidth grows).
