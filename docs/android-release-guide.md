# CropDoctor AI — Android Release Guide

## Prerequisites
- JDK 17 (`JAVA_HOME`)
- Android SDK (`ANDROID_HOME`, API 35)
- Gradle 9.x
- Production HTTPS `API_BASE_URL` (release builds automatically fail on HTTP, `localhost`, `127.0.0.1`, `10.0.2.2`, or `.local` hosts)
- Public `SUPABASE_URL` and `SUPABASE_ANON_KEY` (**never** add `SUPABASE_SERVICE_ROLE_KEY`)

## Version Update Process
Update in `apps/android/app/build.gradle.kts`:
- `versionCode` — strictly increment integer for every Play Store upload.
- `versionName` — semantic version (e.g. `0.9.0-rc1` → `1.0.0`).

## Build Commands
```bash
cd apps/android
export JAVA_HOME="/opt/homebrew/opt/openjdk@17/libexec/openjdk.jdk/Contents/Home"
export ANDROID_HOME="$HOME/Library/Android/sdk"

# 1. Unit tests & debug check
gradle testDebugUnitTest assembleDebug --no-daemon

# 2. Release APK (unsigned unless signing env/key.properties is configured)
API_BASE_URL="https://YOUR-PRODUCTION-DOMAIN/api/v1" gradle assembleRelease --no-daemon

# 3. Release App Bundle (AAB) for Google Play
API_BASE_URL="https://YOUR-PRODUCTION-DOMAIN/api/v1" gradle bundleRelease --no-daemon
```

## Outputs
- Release APK: `apps/android/app/build/outputs/apk/release/`
- Release AAB: `apps/android/app/build/outputs/bundle/release/`
- R8 mapping: `apps/android/app/build/outputs/mapping/release/mapping.txt`

Keep `mapping.txt` privately for crash symbolication of each release.
