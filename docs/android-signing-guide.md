# CropDoctor AI — Android Signing Guide

**Never commit keystores (`*.jks`, `*.keystore`, `*.p12`) or `key.properties` to Git.** Both are already ignored in the root `.gitignore`.

## Option A — Generate a Local Upload Keystore (Owner Only)
```bash
keytool -genkeypair -v \
  -storetype PKCS12 \
  -keystore ~/cropdoctor-upload-key.jks \
  -alias cropdoctor-upload \
  -keyalg RSA -keysize 2048 -validity 10000
```
Back up this keystore and password in a secure password manager — losing an upload key requires Google Play support to reset.

## Option B — Configure via `apps/android/key.properties` (Gitignored)
```properties
RELEASE_STORE_FILE=/absolute/path/to/cropdoctor-upload-key.jks
RELEASE_STORE_PASSWORD=your-store-password
RELEASE_KEY_ALIAS=cropdoctor-upload
RELEASE_KEY_PASSWORD=your-key-password
```

## Option C — Configure via CI/CD Environment Variables
Set the same 4 variables as encrypted secrets:
- `RELEASE_STORE_FILE`
- `RELEASE_STORE_PASSWORD`
- `RELEASE_KEY_ALIAS`
- `RELEASE_KEY_PASSWORD`

When all 4 variables are present and the keystore file exists, Gradle automatically signs `assembleRelease` and `bundleRelease`. Otherwise, Gradle produces an **unsigned** artifact for configuration verification only.
