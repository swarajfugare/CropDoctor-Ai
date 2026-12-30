# Development Setup Guide

This guide lists the exact prerequisites for CropDoctor AI, incorporating findings from our Phase 1 environment inspection on macOS (Apple Silicon).

## 1. Environment Snapshot (Phase 1)

| Tool | Status on Machine | Notes |
|---|---|---|
| Git | Installed (`2.54.0`) | Workspace not yet initialized as a Git repo (`git init`). |
| Node.js / npm | Installed (`v25.8.0` / `11.11.0`) | Ready for `apps/web` and `apps/admin`. |
| Python | Installed (`3.14.5` default, `3.11` via Homebrew) | **Use Python 3.11** for `services/backend` and `services/ai` (best PyTorch/OpenCV compatibility). |
| `uv` | Installed (`0.13.8`) | Fast Python venv & dependency manager. |
| Supabase CLI | Installed (`2.119.0`) | Ready for remote Supabase linking/migrations. |
| Android SDK | Present at `~/Library/Android/sdk` (`android-34`–`36.1`) | `ANDROID_HOME` is unset and `adb` is not on `PATH`. |
| Android Studio | Not found in `/Applications` | Optional if building via Gradle CLI, recommended for emulator/UI preview. |
| JDK 17 / 21 | **MISSING** (only Oracle Java 1.8.0_481 found) | **Required before Phase 2 Android builds.** |
| Docker | **MISSING** | Needed only for local Supabase containers (not needed for remote Supabase Free). |
| `psql` | **MISSING** | Optional; Supabase SQL Editor or CLI can run migrations. |

## 2. Environment Variables

Copy `.env.example` to `.env` before running any service in Phase 2+:

```bash
cp .env.example .env
```

Never commit `.env`, `google-services.json`, `key.properties`, or `*.keystore` files.

## 3. Recommended One-Time Tooling Setup (Before Phase 2)

1. **Initialize Git** (when ready):
   ```bash
   git init
   ```
2. **Install JDK 17** (required for Kotlin / Android Gradle Plugin / Jetpack Compose):
   ```bash
   brew install openjdk@17
   ```
3. **Export Android SDK paths** in `~/.zshrc`:
   ```bash
   export ANDROID_HOME="$HOME/Library/Android/sdk"
   export PATH="$PATH:$ANDROID_HOME/platform-tools:$ANDROID_HOME/emulator"
   ```
4. **Python 3.11 virtual environments** (in Phase 2 when scaffolding `services/backend` and `services/ai`):
   ```bash
   uv venv --python /opt/homebrew/bin/python3.11 services/backend/.venv
   ```

## 4. Path Note

The current workspace directory has a leading space (`CropDoctor-Ai` → `" CropDoctor-Ai"`). Always quote paths in shell commands, or rename the folder to `CropDoctor-AI` before initializing Android Gradle builds (some Gradle/NDK scripts dislike leading spaces).
