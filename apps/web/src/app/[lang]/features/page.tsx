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
        <h1>{t.sections.featuresTitle}</h1>
        <p className="muted" style={{ maxWidth: 740, marginBottom: 20 }}>
          {t.hero.subtitle}
        </p>

        <div className="grid">
          {t.features.map((f) => (
            <div className="card" key={f.title}>
              <h3>{f.title}</h3>
              <p>{f.body}</p>
            </div>
          ))}
        </div>

        <div className="notice" style={{ marginTop: 24 }}>
          <strong>{t.hero.disclaimerTitle}</strong> {t.hero.disclaimerBody}
        </div>

        <div className="cta-row" style={{ marginTop: 24 }}>
          <Link className="btn" href={`/${lang}/download`}>
            {t.hero.ctaDownload}
          </Link>
          <Link className="btn-outline" href={`/${lang}/contact`}>
            {t.nav.contact}
          </Link>
        </div>
      </div>
    </section>
  );
}
