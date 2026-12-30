# CropDoctor AI — GitHub Repository Security Audit

**Repository:** `https://github.com/swarajfugare/CropDoctor-Ai` (`main` @ `702b38f`)

## Tracked vs. Ignored Sensitive Files
| Category | Status | Evidence |
|---|---|---|
| Root `.env` | **IGNORED (Safe)** | Not in `git ls-files`; matched by `.gitignore:6` |
| `apps/admin/.env.local` | **IGNORED (Safe)** | Not in `git ls-files`; matched by `.gitignore:9` |
| `apps/android/local.properties` | **IGNORED (Safe)** | Not in `git ls-files`; matched by `.gitignore:82` |
| Keystores / `key.properties` | **IGNORED (Safe)** | Zero `.jks`/`.keystore`/`.p12`/`key.properties` tracked |
| `SUPABASE_SERVICE_ROLE_KEY` / `SUPABASE_JWT_SECRET` | **NOT IN REPO** | Zero secret values in tracked files or `.next` client bundles |
| Debug/Release APK/AAB outputs | **IGNORED (Safe)** | Matched by `apps/android/**/build/` and `*.apk`/`*.aab` |
| AI Model (`mobilenetv3_v1/best_model.pt`) | **TRACKED (`6.9 MB`)** | Nested under `services/ai/models/mobilenetv3_v1/`; `.gitignore:68` only matched `services/ai/models/*.pt` |

## Recommendations
1. Keep `.gitignore` exclusions intact; never force-add `.env*` or `key.properties`.
2. Update `.gitignore` pattern to `services/ai/models/**/*.pt` (and `.pth`/`.onnx`) before training larger future models so multi-hundred-MB weights stay out of Git history.
3. Rotate keys immediately if a secret is ever committed — deleting in a later commit does not remove Git history.
