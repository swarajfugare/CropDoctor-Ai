import fs from "node:fs";
import path from "node:path";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { DICTIONARIES, isLocale, SITE_URL } from "@/lib/i18n";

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
}

function getReleaseMetadata(): ReleaseMetadata | null {
  try {
    const metaPath = path.join(process.cwd(), "public", "downloads", "release-metadata.json");
    const apkPath = path.join(process.cwd(), "public", "downloads", "cropdoctor-ai-latest.apk");
    if (!fs.existsSync(metaPath) || !fs.existsSync(apkPath)) return null;
    return JSON.parse(fs.readFileSync(metaPath, "utf8")) as ReleaseMetadata;
  } catch {
    return null;
  }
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
                  {s.downloadReadyNote}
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
