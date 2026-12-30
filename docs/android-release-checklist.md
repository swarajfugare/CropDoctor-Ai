# CropDoctor AI — Android Release Checklist

## Before Building
- [ ] `versionCode` incremented and `versionName` updated
- [ ] `API_BASE_URL` uses production **HTTPS** (no emulator/LAN/localhost URL)
- [ ] `SUPABASE_SERVICE_ROLE_KEY` is NOT present anywhere in `apps/android/`
- [ ] `allowBackup="false"` and backup exclusion XML rules verified
- [ ] R8 `isMinifyEnabled = true` and `isShrinkResources = true` enabled
- [ ] Adaptive launcher icon verified on device launcher

## Automated Checks
- [ ] `gradle testDebugUnitTest --no-daemon` passes
- [ ] `gradle lintDebug --no-daemon` passes (no fatal errors)
- [ ] `gradle assembleRelease --no-daemon` passes
- [ ] `gradle bundleRelease --no-daemon` passes

## Internal Device Testing Checklist
- [ ] Fresh install, login, session restore after restart
- [ ] Legacy session migration (if upgrading from pre-7.1 build)
- [ ] 401 token refresh under active usage
- [ ] Marathi (`mr`), Hindi (`hi`), and English (`en`) layout check
- [ ] Offline Diary / Expense / Follow-up CREATE, UPDATE, DELETE replay
- [ ] Offline CameraX scan capture, image preservation, and upload on reconnect
- [ ] Follow-up notification permission rationale (Android 13+) and delivery
- [ ] Confirm AI disclaimer clearly notes screening limitations (`32.75%` PlantDoc field accuracy)

## Play Store Preparation
- [ ] Signed AAB uploaded to **Internal Testing** track first
- [ ] Privacy Policy URL live & matches actual app data practices
- [ ] Data Safety form accurately declares camera/image uploads and account email
- [ ] Store screenshots & Marathi/Hindi/English listing copy reviewed
