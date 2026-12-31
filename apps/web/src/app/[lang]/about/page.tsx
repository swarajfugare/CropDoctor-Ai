import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DICTIONARIES, isLocale, SITE_URL } from "@/lib/i18n";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string }>;
}): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  const t = DICTIONARIES[lang].about;
  return {
    title: `${t.title} — CropDoctor AI`,
    description: t.intro,
    alternates: {
      canonical: `${SITE_URL}/${lang}/about`,
      languages: {
        mr: `${SITE_URL}/mr/about`,
        hi: `${SITE_URL}/hi/about`,
        en: `${SITE_URL}/en/about`,
      },
    },
  };
}

export default async function AboutPage({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const t = DICTIONARIES[lang].about;
  const features = DICTIONARIES[lang].features;

  return (
    <section className="section">
      <div className="container">
        <div className="split-grid" style={{ marginBottom: 40 }}>
          <div>
            <img
              src="/brand/logo-primary.png"
              alt="CropDoctor AI"
              width={180}
              height={40}
              style={{ height: 38, width: "auto", marginBottom: 16 }}
            />
            <h1 style={{ fontSize: "clamp(1.85rem, 3.6vw, 2.7rem)", margin: "0 0 14px" }}>
              {t.title}
            </h1>
            <p className="muted" style={{ fontSize: "1.06rem", lineHeight: 1.7 }}>
              {t.intro}
            </p>
          </div>
          <div className="visual-frame">
            <img
              src="/images/advisory-landscape-3d.webp"
              alt={t.title}
              width={1200}
              height={675}
            />
          </div>
        </div>

        <h2 className="section-title">{t.principlesTitle}</h2>
        <div className="card" style={{ marginBottom: 36 }}>
          <ul style={{ margin: 0, paddingLeft: 20, display: "grid", gap: 10 }}>
            {t.principles.map((p) => (
              <li key={p} style={{ fontSize: "1.01rem" }}>{p}</li>
            ))}
          </ul>
        </div>

        <h2 className="section-title">{DICTIONARIES[lang].sections.featuresTitle}</h2>
        <div className="grid">
          {features.map((f) => (
            <div className="card card-interactive" key={f.title}>
              <h3 style={{ marginTop: 0 }}>{f.title}</h3>
              <p className="muted" style={{ marginBottom: 0 }}>{f.body}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
