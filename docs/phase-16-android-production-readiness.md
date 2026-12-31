# Phase 16 — Android Production Readiness & Play Store Report

**Application ID:** `com.cropdoctor.ai`  
**Version:** `0.9.0-rc1` (`versionCode = 1`)  
**Production API:** `https://farmer.refixer.in/api/v1`  
**Privacy Policy URL:** `https://farmer.refixer.in/en/privacy`

---

## 1. Architecture & Screen Audit
- **Screens Verified:** Welcome, Login, Register, Forgot Password, Home Dashboard, My Farm, Farm Detail, Plot Detail, AI Leaf Scanner, Scan Detail, Reports Hub (Overview + Smart Intelligence + Financial Intelligence + Farm Calendar + Scans + Diary + Expenses + Advisory), Profile & Settings.
- **Dead Code Removed:** Removed unused `placeholder/ComingSoonScreens.kt`.
- **Privacy & Deletion Access:** Added in-app **Privacy Policy** and **Request Account Deletion** links in [ProfileScreen.kt](file:///Users/swarajfugare/Downloads/CropDoctor-Ai/apps/android/app/src/main/java/com/cropdoctor/ai/profile/ProfileScreen.kt) localized in `en`, `hi`, and `mr`.

## 2. AI Pipeline, Offline Sync & Security Review
- **AI Pipeline:** CameraX + Gallery Photo Picker, client-side compression, multipart upload to `/api/v1/scans/analyze` (`gemini-3.5-flash-lite`), low-confidence/uncertainty preservation, scan persistence in Supabase.
- **Offline Sync:** Room DB (`cropdoctor_local.db`) + `SyncWorker` + `SyncPolicy` (`RETRYABLE`, `CONFLICT`, `AUTH_EXPIRED`, `PERMANENT_VALIDATION`, `MAX_RETRIES = 8`, queue coalescing).
- **Security:** `AndroidKeystoreSessionCipher` (AES-256-GCM), `allowBackup="false"`, `cleartextTrafficPermitted="false"`, `HttpLoggingInterceptor.Level.NONE` in release builds, `validateReleaseApiBaseUrl`, `validateReleaseSigning`.

## 3. Physical-Device Testing Kit (Manual Checklist)
Because no physical Android phone is attached in this environment, execute on a real device before Play Store Public Production promotion:
1. **Auth:** Register new account → confirm email → login → logout → password recovery.
2. **AI Scanner:** Grant `CAMERA` permission → photograph a real crop leaf → verify Gemini response, confidence score, and saved scan history.
3. **Offline:** Enable Airplane Mode → create diary & expense entries → force-stop & reopen → disable Airplane Mode → confirm WorkManager sync without duplicates.
4. **Notifications (Android 13+):** Grant `POST_NOTIFICATIONS` → verify follow-up reminder notification.
5. **Multilingual:** Switch English ↔ Hindi ↔ Marathi and verify all screens.
6. **Account Deletion:** Tap *Request Account Deletion* in Profile and verify browser opens `https://farmer.refixer.in/{lang}/contact`.
