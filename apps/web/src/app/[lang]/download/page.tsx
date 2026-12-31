import fs from "node:fs";
import path from "node:path";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { DICTIONARIES, isLocale, Locale, SITE_URL } from "@/lib/i18n";

const INSTALL_GUIDE: Record<
  Locale,
  {
    stepsTitle: string;
    steps: string[];
    permsTitle: string;
    perms: string[];
    releasedLabel: string;
  }
> = {
  mr: {
    stepsTitle: "Android वर अ‍ॅप कसे इन्स्टॉल करावे",
    steps: [
      "१. वरील Download APK बटणावर टॅप करून cropdoctor-ai-v0.9.0-rc1.apk फाईल डाउनलोड करा.",
      "२. डाउनलोड पूर्ण झाल्यावर फाईल उघडा; Android ने विचारल्यास तुमच्या ब्राउझरसाठी 'Install unknown apps' ला परवानगी द्या.",
      "३. 'Install' वर टॅप करा आणि अ‍ॅप उघडून ईमेल व पासवर्डने साइन-इन करा.",
    ],
    permsTitle: "अ‍ॅप परवानग्या (Permissions)",
    perms: [
      "कॅमेरा व गॅलरी: पिकांच्या पानांचे फोटो घेण्यासाठी आणि AI तपासणीसाठी.",
      "सूचना (Notifications): कृषी सल्ला, फॉलो-अप आठवण आणि प्लॅटफॉर्म घोषणांसाठी.",
      "इंटरनेट: AI निदान व डेटा सिंकसाठी (ऑफलाइन नोंदी Room मध्ये सुरक्षित राहतात).",
    ],
    releasedLabel: "अद्ययावत दिनांक",
  },
  hi: {
    stepsTitle: "Android पर ऐप कैसे इंस्टॉल करें",
    steps: [
      "1. ऊपर दिए Download APK बटन पर टैप करके APK फ़ाइल डाउनलोड करें।",
      "2. डाउनलोड पूरा होने पर फ़ाइल खोलें; यदि Android पूछे तो ब्राउज़र के लिए 'Install unknown apps' की अनुमति दें।",
      "3. 'Install' पर टैप करें और ऐप खोलकर ईमेल व पासवर्ड से साइन-इन करें।",
    ],
    permsTitle: "ऐप अनुमतियाँ (Permissions)",
    perms: [
      "कैमरा और गैलरी: फसल की पत्ती की फोटो लेने और AI जांच के लिए।",
      "सूचनाएँ (Notifications): कृषि सलाह, फॉलो-अप रिमाइंडर और घोषणाओं के लिए।",
      "इंटरनेट: AI जांच और क्लाउड सिंक के लिए (ऑफलाइन रिकॉर्ड सुरक्षित रहते हैं)।",
    ],
    releasedLabel: "अपडेट तिथि",
  },
  en: {
    stepsTitle: "How to Install on Android",
    steps: [
      "1. Tap the Download APK button above to save the signed release APK.",
      "2. Open the downloaded file; if prompted by Android, allow 'Install unknown apps' for your browser or Files app.",
      "3. Tap Install, open CropDoctor AI, and sign in or create your farmer account.",
    ],
    permsTitle: "Permissions Used by the App",
    perms: [
      "Camera & Photos: Capture or select crop leaf images for AI diagnosis.",
      "Notifications: Receive crop advisories, follow-up reminders, and platform alerts.",
      "Internet: Run server-side Gemini AI scans and sync records (offline data is cached safely in Room).",
    ],
    releasedLabel: "Last Updated",
  },
};

export const dynamic = "force-dynamic";

interface ReleaseMetadata {
  application_id: string;
  version_name: string;
  version_code: number;
  min_sdk: number;
  target_sdk: number;
  filename: string;
  download_filename: string;
  download_url: string;
  size_bytes: number;
  sha256: string;
  released_at: string;
  release_notes?: string | null;
}

function getReleaseMetadata(): ReleaseMetadata | null {
  const candidates = [
    path.join(process.cwd(), "apps", "web", "public", "downloads"),
    path.join(process.cwd(), "public", "downloads"),
    path.resolve(process.cwd(), "..", "..", "apps", "web", "public", "downloads"),
  ];
  for (const dir of candidates) {
    try {
      const metaPath = path.join(dir, "release-metadata.json");
      const apkPath = path.join(dir, "cropdoctor-ai-latest.apk");
      if (fs.existsSync(metaPath) && fs.existsSync(apkPath)) {
        const stat = fs.statSync(apkPath);
        const parsed = JSON.parse(fs.readFileSync(metaPath, "utf8")) as ReleaseMetadata;
        return {
          ...parsed,
          size_bytes: stat.size,
          download_url: "/download/cropdoctor-ai-latest.apk",
        };
      }
    } catch {
      // Try next candidate
    }
  }
  return null;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string }>;
}): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  const s = DICTIONARIES[lang].sections;
  return {
    title: `${s.downloadTitle} — CropDoctor AI`,
    description: s.downloadBody,
    alternates: {
      canonical: `${SITE_URL}/${lang}/download`,
      languages: {
        mr: `${SITE_URL}/mr/download`,
        hi: `${SITE_URL}/hi/download`,
        en: `${SITE_URL}/en/download`,
      },
    },
  };
}

export default async function DownloadPage({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const t = DICTIONARIES[lang];
  const s = t.sections;
  const release = getReleaseMetadata();
  const sizeMb = release ? (release.size_bytes / (1024 * 1024)).toFixed(2) : null;
  const guide = INSTALL_GUIDE[lang];
  const releasedDate = release ? new Date(release.released_at).toLocaleDateString() : null;

  return (
    <section className="section">
      <div className="container split-grid">
        <div>
          <img
            src="/brand/app-icon.png"
            alt="CropDoctor AI App Icon"
            width={76}
            height={76}
            style={{ borderRadius: 18, marginBottom: 18 }}
          />
          <h1 style={{ fontSize: "clamp(1.85rem, 3.6vw, 2.7rem)", margin: "0 0 14px" }}>
            {s.downloadTitle}
          </h1>
          <p className="muted" style={{ fontSize: "1.05rem", marginBottom: 20 }}>
            {s.downloadBody}
          </p>

          {release ? (
            <>
              <div className="card" style={{ marginBottom: 20, display: "grid", gap: 10 }}>
                <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 8 }}>
                  <strong>v{release.version_name} (Build {release.version_code})</strong>
                  <span className="pill">{sizeMb} MB · Android 7.0+ (API {release.min_sdk})</span>
                </div>
                <div className="muted" style={{ fontSize: "0.86rem" }}>
                  {s.downloadReadyNote} {releasedDate ? `· ${guide.releasedLabel}: ${releasedDate}` : ""}
                </div>
                <div style={{ fontSize: "0.78rem", color: "var(--muted)", wordBreak: "break-all" }}>
                  SHA-256: <code>{release.sha256}</code>
                </div>
              </div>

              <div className="cta-row" style={{ marginBottom: 18 }}>
                <a
                  className="btn"
                  href={release.download_url}
                  download={release.download_filename}
                >
                  {s.downloadCta} ({sizeMb} MB)
                </a>
                <Link className="btn-outline" href={`/${lang}/features`}>
                  {t.sections.featuresTitle}
                </Link>
              </div>
              <p className="muted" style={{ fontSize: "0.85rem", margin: 0 }}>
                Package ID: <code>{release.application_id}</code> · {s.downloadNote}
              </p>
              <div className="card" style={{ marginTop: 18, display: "grid", gap: 10 }}>
                <h3 style={{ margin: 0, fontSize: "1.02rem" }}>{guide.stepsTitle}</h3>
                <div style={{ display: "grid", gap: 6, fontSize: "0.9rem" }} className="muted">
                  {guide.steps.map((step) => (
                    <div key={step}>{step}</div>
                  ))}
                </div>
                <h4 style={{ margin: "6px 0 0", fontSize: "0.94rem" }}>{guide.permsTitle}</h4>
                <ul style={{ margin: 0, paddingLeft: 18, display: "grid", gap: 4, fontSize: "0.86rem" }} className="muted">
                  {guide.perms.map((perm) => (
                    <li key={perm}>{perm}</li>
                  ))}
                </ul>
              </div>
            </>
          ) : (
            <>
              <div className="notice" style={{ marginBottom: 22 }}>
                <strong>{s.downloadUnavailable}</strong>
                <div style={{ marginTop: 6 }}>{s.downloadNote}</div>
              </div>
              <div className="cta-row">
                <Link className="btn" href={`/${lang}/features`}>
                  {t.sections.featuresTitle}
                </Link>
                <Link className="btn-outline" href={`/${lang}/contact`}>
                  {t.nav.contact}
                </Link>
              </div>
            </>
          )}
        </div>

        <div className="phone-mockup-shell">
          <div className="phone-mockup-screen">
            <img
              src="/screenshots/android-welcome.png"
              alt="CropDoctor AI Android App"
              width={540}
              height={1200}
            />
          </div>
        </div>
      </div>
    </section>
  );
}
