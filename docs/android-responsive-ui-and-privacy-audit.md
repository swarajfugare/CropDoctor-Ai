# CropDoctor AI — Android Responsive UI & Privacy Audit

**Application ID:** `com.cropdoctor.ai`  
**Version:** `0.9.0-rc1` (`versionCode = 1`)  
**Baseline Commit:** `3499c07`  

---

## 1. Responsive UI & Devanagari Layout Audit

### 1.1 Screen & Component Fixes
- **Dashboard (`DashboardScreen.kt`)**
  - Added `BoxWithConstraints` to the Quick Actions grid so columns adapt automatically (`2` columns when `maxWidth < 340.dp`, `3` columns otherwise), preventing card/text clipping on compact screens and large font scales.
- **AI Crop Scanner (`ScanScreens.kt`)**
  - Added `BoxWithConstraints` to Capture / Gallery controls so action buttons stack vertically when `maxWidth < 340.dp`, preventing Marathi and Hindi label clipping.
- **Scan Report Detail (`ScanReportDetailScreen.kt`)**
  - Added `.imePadding().navigationBarsPadding()` to handle software keyboard and system navigation bar insets safely.
  - Converted badge, feedback, and quick-question `Row`s to `FlowRow` so multi-word English, Hindi, and Marathi chips wrap cleanly instead of overflowing horizontally.
- **Profile (`ProfileScreen.kt`)**
  - Converted the language `FilterChip` `Row` to `FlowRow` so `English`, `हिन्दी`, and `मराठी` chips wrap cleanly on narrow viewports and larger font scales.
- **Bottom Navigation (`AppNavigation.kt`)**
  - Updated `NavigationBarItem` labels to `maxLines = 2, overflow = TextOverflow.Ellipsis` to prevent single-line truncation or overlap across English, Hindi, and Marathi.

### 1.2 Localized Error Strings
Added farmer-friendly localized error strings in `res/values/strings.xml`, `res/values-hi/strings.xml`, and `res/values-mr/strings.xml`:
- `error_rate_limited`
- `error_timeout`
- `error_server_unavailable`
- `error_no_internet_retry`

---

## 2. Technical Information Privacy Cleanup

Removed internal, developer-only, and diagnostic details from farmer-facing screens:
- **`DashboardScreen.kt`**: Removed `StatusPill` from the header (shows localized `error_no_internet_retry` text only when `!isOnline`) and removed the `Server: Connected` / `server_connected` / `server_checking` status badge from `Crop Health Overview`.
- **`ScanScreens.kt`**: Removed `StatusPill` from the `ScanScreen` header and replaced `${report.modelVersion} • ${report.reviewStatus}` in `ScanDetailScreen` with `listOfNotNull(report.cropName, report.createdAt.take(10)).joinToString(" • ")`.
- **`ScanReportDetailScreen.kt`**: Removed the expandable `Technical Details` card (`Scan ID`, `Model`, `Review Status`, `Raw Confidence`).
- **`Phase5Screens.kt`**: Replaced `${s.createdAt.take(10)} • ${s.modelVersion}` with `listOfNotNull(s.cropName, s.createdAt.take(10)).joinToString(" • ")`.
- **`ProfileScreen.kt`**: Removed `${stringResource(R.string.api_endpoint)}: ${BuildConfig.API_BASE_URL}` from the Language Settings card.
- **`Network.kt` (`ErrorParser.fromThrowable()`)**: Sanitized HTTP 500+, `SocketTimeoutException`, and generic exceptions into plain farmer-friendly messages (`"Service is temporarily unavailable. Please try again."`, `"The server is taking longer than expected. Please try again."`, `"Something went wrong. Please try again."`), and parsed `Retry-After` on HTTP 429 without setting `isUnauthorized`.
- **`AppContainer.kt`**: Verified `HttpLoggingInterceptor` uses `Level.BASIC` in `DEBUG` and `Level.NONE` in release builds.

---

## 3. Emulator Multi-Size QA (`Pixel_8a`)

- Installed `app-debug.apk` on `Pixel_8a` (`Performing Streamed Install` -> `Success`) and launched `com.cropdoctor.ai`.
- Captured screenshots across four viewport/font configurations:
  - `640x1280` with `font_scale 1.3` (`qa_320x640_font13.png`, `189K`)
  - `360x800` (`qa_360x800.png`, `189K`)
  - `390x844` (`qa_390x844.png`, `188K`)
  - `432x960` (`qa_432x960.png`, `191K`)
- Visual inspection of `qa_320x640_font13.png` and `qa_432x960.png` confirmed clean rendering of the official logo, hero text, `English` / `हिन्दी` / `मराठी` language chips, and CTA buttons with zero clipping or overflow.
- **Limitation:** Only unauthenticated Welcome/Onboarding screens were visually captured on `Pixel_8a` because no farmer test credentials are stored in the workspace; authenticated screens are verified by Kotlin compilation, unit tests, and Android Lint.

---

## 4. Verification & Build Artifacts

- **Unit Tests:** Added `apps/android/app/src/test/java/com/cropdoctor/ai/PrivacyAndErrorSanitizationTest.kt`.
- **Gradle Verification:** `./gradlew testDebugUnitTest lintDebug assembleDebug assembleRelease` -> `BUILD SUCCESSFUL` (108 actionable tasks, 32s).
- **Artifacts:**
  - **Debug APK:** `apps/android/app/build/outputs/apk/debug/app-debug.apk` (`21M`)
  - **Signed Release APK:** `apps/android/app/build/outputs/apk/release/app-release.apk` (`3.3M`)
- **Signing Verification (`apksigner verify --print-certs`):**
  - `Signer #1 certificate DN: CN=Swaraj Fugare, OU=Swaraj, O=Swaraj, L=Pandharpur, ST=Maharashtra, C=India`
  - `SHA-256`: `53c5899a55e08bd8c886afe87292e04263d808208e0602c66837079ea3a27f63`
