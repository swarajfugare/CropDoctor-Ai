# Phase 11 — Google Play Store Launch Preparation Kit

**Application ID:** `com.cropdoctor.ai`  
**App Name:** `CropDoctor AI`  
**Version:** `0.9.0-rc1` (`versionCode = 1`)  
**Production Website:** `https://farmer.refixer.in`  
**Production API:** `https://farmer.refixer.in/api/v1`

---

## 1. Implemented Feature Audit (Android)
- **Fully Implemented:**
  - Authentication: Email/password Sign Up, Sign In, Email Confirmation resend, Password Recovery, Session Persistence (Android Keystore), Token Refresh (`TokenRefreshAuthenticator`), Logout.
  - Farmer Profile & Localization: View/edit profile (`full_name`, `phone`, `district`, `state`, `preferred_language`), English (`en`), Hindi (`hi`), Marathi (`mr`).
  - Farm, Plot & Crop Management: Create/edit/delete farms, create/edit plots, create/edit crops, dashboard counts.
  - AI Crop Leaf Scanner: CameraX capture + Gallery Photo Picker, client-side image compression, Gemini API screening via Fastify backend, private Supabase image upload, scan history, scan details, farmer feedback submission.
  - Reports & Advisories: Overview KPIs, crop health timeline, approved agronomy advisories, search & filters.
  - Farmer Productivity & Offline Sync: Farm Diary, Expenses, Follow-up reminders (`FollowUpReminderWorker` + `POST_NOTIFICATIONS` on Android 13+), Room local DB + `SyncWorker` offline queue.
- **Unused Legacy File:** `apps/android/app/src/main/java/com/cropdoctor/ai/placeholder/ComingSoonScreens.kt` (not wired to active navigation; kept inert).
- **Third-Party SDKs / Backend Services:** Jetpack Compose, Retrofit/OkHttp, Room, WorkManager, CameraX, Coil, Supabase Auth/PostgreSQL/Storage, Google Gemini API (`gemini-3.5-flash-lite` server-side). No AdMob/analytics/crash-reporting SDKs.

---

## 2. Store Listing Copy (Play Console)

### English (`en-US` / `en-IN`)
- **App Title (<=30 chars):** `CropDoctor AI` (13 chars)
- **Short Description (<=80 chars):** `AI crop leaf screening, farm diary, expense tracking & agronomy advisories.` (75 chars)
- **Full Description:**
  > CropDoctor AI helps farmers manage their farms, plots, crops, and daily agricultural records in English, Hindi, and Marathi — with offline-first support.
  >
  > **Key Features:**
  > - **AI Crop Leaf Screening:** Capture or upload a crop leaf photo for preliminary AI visual screening and save scan history per farm and crop. *(Note: AI outputs are preliminary screening indicators, not guaranteed diagnoses or a substitute for qualified agricultural officers / KVK advice.)*
  > - **Farm, Plot & Crop Management:** Organize multiple farms, soil/irrigation plot details, and active crop cycles.
  > - **Farm Diary, Expenses & Follow-Ups:** Record field activities, categorize expenses, and schedule follow-up reminders with offline Room storage and automatic background sync.
  > - **Reports & Expert-Reviewed Advisories:** Track farm health timelines and read approved multilingual agricultural advisories.
  > - **Privacy-First:** Crop scan images are stored in private storage scoped strictly to your account.
- **Category:** `Productivity` (or `Tools`)
- **Suggested Tags:** Agriculture, Farm Management, Crop Health, Farming Diary
- **Website URL:** `https://farmer.refixer.in/en`
- **Privacy Policy URL:** `https://farmer.refixer.in/en/privacy` (or `/mr/privacy`)
- **Support Contact:** `NEEDS CONFIRMATION` (public support email; currently Contact form at `https://farmer.refixer.in/en/contact`)

### Marathi (`mr-IN`)
- **App Title (<=30 chars):** `CropDoctor AI` (13 chars)
- **Short Description (<=80 chars):** `AI पीक तपासणी, शेती डायरी, खर्च नोंद व कृषी सल्ला मराठीत.` (58 chars)
- **Full Description:**
  > CropDoctor AI शेतकऱ्यांना मराठी, हिंदी आणि इंग्रजी भाषेत शेत, प्लॉट, पीक, खर्च व दैनंदिन शेती नोंदी ठेवण्यास मदत करते — ऑफलाइन सुविधेसह.
  >
  > **मुख्य वैशिष्ट्ये:**
  > - **AI पीक पान तपासणी:** पिकाच्या पानाचा फोटो काढून किंवा अपलोड करून प्राथमिक AI तपासणी मिळवा आणि स्कॅन इतिहास जतन करा. *(टीप: AI निष्कर्ष केवळ प्राथमिक मार्गदर्शनासाठी आहेत; निश्चित निदान किंवा रासायनिक उपचारापूर्वी कृषी अधिकारी / KVK चा सल्ला घ्या.)*
  > - **शेत, प्लॉट व पीक व्यवस्थापन:** अनेक शेते, माती/सिंचन माहिती आणि पिकांची नोंद ठेवा.
  > - **शेती डायरी, खर्च व फॉलो-अप रिमाइंडर्स:** ऑफलाइन नोंद आणि नेटवर्क आल्यावर स्वयंचलित सिंक.
  > - **अहवाल व कृषी सल्ला:** पिकांच्या आरोग्याचा आढावा आणि मंजूर कृषी सल्ला वाचा.

### Hindi (`hi-IN`)
- **App Title (<=30 chars):** `CropDoctor AI` (13 chars)
- **Short Description (<=80 chars):** `AI फसल पत्ती जांच, कृषि डायरी, खर्च रिकॉर्ड और सलाह हिंदी में।` (62 chars)
- **Full Description:**
  > CropDoctor AI किसानों को हिंदी, मराठी और अंग्रेज़ी में खेत, प्लॉट, फसल, खर्च और दैनिक कृषि रिकॉर्ड रखने में मदद करता है — ऑफ़लाइन सहायता के साथ।
  >
  > **मुख्य विशेषताएँ:**
  > - **AI फसल पत्ती जांच:** पत्ती की फ़ोटो लेकर या अपलोड करके प्रारंभिक AI जांच प्राप्त करें और स्कैन इतिहास सुरक्षित रखें। *(नोट: AI परिणाम केवल प्रारंभिक जानकारी के लिए हैं; निश्चित निदान या रासायनिक उपचार से पहले कृषि अधिकारी / KVK से सलाह लें।)*
  > - **खेत, प्लॉट व फसल प्रबंधन:** कई खेतों, मिट्टी/सिंचाई विवरण और फसलों का रिकॉर्ड रखें।
  > - **कृषि डायरी, खर्च व फॉलो-अप रिमाइंडर:** ऑफ़लाइन एंट्री और नेटवर्क मिलने पर स्वचालित सिंक।
  > - **रिपोर्ट व स्वीकृत कृषि सलाह:** फसल स्वास्थ्य समयरेखा और बहुभाषी सलाह पढ़ें।

---

## 3. Google Play Data Safety Matrix
| Data Type | Collected | Shared | Purpose | Required / Optional | Retention & Deletion |
|---|---|---|---|---|---|
| Email address | Yes | No (Supabase Auth only) | Account auth & email confirmation | Required | Retained until account deletion request |
| User IDs (UUID) | Yes | No | Account isolation & RLS | Required (auto) | Retained until account deletion |
| Name | Yes | No | Farmer profile display | Required | Editable; deleted on account deletion |
| Phone number | Yes (optional) | No | Farmer profile | Optional | Editable/clearable in Profile |
| Approximate location (village/district/state/text) | Yes (user-entered text only; no GPS SDK) | No | Farm/profile context | Optional | Editable/deletable in Farm/Profile |
| Photos (crop leaf images) | Yes | Yes — sent via backend to **Google Gemini API** for screening | AI crop leaf screening & scan history | Optional (only when scanning) | Stored in private Supabase Storage; scan deletion supported |
| User-generated farm/diary/expense/follow-up text | Yes | No | App functionality & offline sync | Optional | Editable/deletable |
| Crash logs / Diagnostics / Ad ID | No third-party crash/ad SDK | No | — | — | Server logs request IDs only |
| Encryption in transit | Yes (HTTPS/TLS enforced) | — | — | — | — |
| Data deletion mechanism | Contact page request (`/contact`) | — | — | — | In-app self-serve account deletion: Not yet implemented (`NEEDS CONFIRMATION` if required before Public Production) |

---

## 4. Content Rating, Target Audience & App Access
- **Ads Declaration:** **No**, the app contains no ads (no AdMob or ad SDKs).
- **Target Audience:** `18+` / General Agricultural Users (not targeted at children).
- **Content Rating (IARC):** All-ages / `Everyone` (utility & productivity; no violence, sexual content, gambling, or user-to-user chat).
- **App Access (Play Console):** Login is required for core functionality. Provide a dedicated, non-admin **Play Reviewer Farmer Test Account** in Play Console App Access (never use Super Admin credentials).

---

## 5. Graphic Asset Checklist
- **App Icon (`512 x 512 px` PNG, 32-bit, max 1024 KB):** Missing exported PNG (`apps/android` currently has vector adaptive icon `ic_launcher_foreground.xml` + `ic_launcher_background.xml` only). Export/render from adaptive icon.
- **Feature Graphic (`1024 x 500 px` PNG/JPG):** Missing — create using approved CropDoctor AI branding.
- **Phone Screenshots (min 2, recommended 4–6, `1080 x 1920` or `1080 x 2400`):** Missing — capture real screenshots from a physical device or Pixel_8a emulator running `app-release.apk` (Dashboard, AI Scanner, Scan Result, My Farm, Reports/Diary).

---

## 6. Internal Testing Release Notes (`0.9.0-rc1`, `versionCode 1`)
- Initial Internal Testing release of CropDoctor AI (`com.cropdoctor.ai`).
- Includes multilingual UI (English, Hindi, Marathi), farm/plot/crop management, Gemini AI crop leaf screening, scan history, reports, advisories, diary/expenses, follow-up reminders, and offline Room sync.
- Known gap: Physical-device smoke testing pending on this build.
