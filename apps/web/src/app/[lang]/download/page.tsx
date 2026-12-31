import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { DICTIONARIES, isLocale, SITE_URL } from "@/lib/i18n";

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
