import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { DICTIONARIES, isLocale, SITE_URL } from "@/lib/i18n";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string }>;
}): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  const t = DICTIONARIES[lang];
  return {
    title: `${t.sections.featuresTitle} — CropDoctor AI`,
    description: t.hero.subtitle,
    alternates: {
      canonical: `${SITE_URL}/${lang}/features`,
      languages: {
        mr: `${SITE_URL}/mr/features`,
        hi: `${SITE_URL}/hi/features`,
        en: `${SITE_URL}/en/features`,
      },
    },
  };
}

export default async function FeaturesPage({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const t = DICTIONARIES[lang];

  return (
    <section className="section">
      <div className="container">
        <div className="split-grid" style={{ marginBottom: 44 }}>
          <div>
            <span className="eyebrow">{t.hero.eyebrow}</span>
            <h1 style={{ fontSize: "clamp(1.85rem, 3.6vw, 2.75rem)", margin: "0 0 14px" }}>
              {t.sections.featuresTitle}
            </h1>
            <p className="muted" style={{ fontSize: "1.05rem", marginBottom: 22 }}>
              {t.hero.subtitle}
            </p>
            <div className="cta-row">
              <Link className="btn" href={`/${lang}/download`}>
                {t.hero.ctaDownload}
              </Link>
              <Link className="btn-outline" href={`/${lang}/diseases`}>
                {t.hero.ctaDiseases}
              </Link>
            </div>
          </div>
          <div className="visual-frame">
            <img
              src="/images/scanner-leaf-3d.webp"
              alt={t.sections.featuresTitle}
              width={900}
              height={900}
            />
          </div>
        </div>

        <div className="grid">
          {t.features.map((f, idx) => (
            <div className="card card-interactive" key={f.title}>
              <span className="pill" style={{ marginBottom: 10 }}>0{idx + 1}</span>
              <h3 style={{ marginTop: 0 }}>{f.title}</h3>
              <p className="muted" style={{ marginBottom: 0 }}>{f.body}</p>
            </div>
          ))}
        </div>

        <div className="split-grid" style={{ marginTop: 44 }}>
          <div className="visual-frame">
            <img
              src="/images/farm-records-3d.webp"
              alt="Digital farm and plot records"
              width={900}
              height={900}
              loading="lazy"
            />
          </div>
          <div className="notice">
            <strong>{t.hero.disclaimerTitle}</strong> {t.hero.disclaimerBody}
          </div>
        </div>
      </div>
    </section>
  );
}
