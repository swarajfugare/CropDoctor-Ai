import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DICTIONARIES, isLocale, SITE_URL } from "@/lib/i18n";
import { fetchPublicAdvisories } from "@/lib/publicApi";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string }>;
}): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  const t = DICTIONARIES[lang].advisories;
  return {
    title: `${t.title} — CropDoctor AI`,
    description: t.subtitle,
    alternates: {
      canonical: `${SITE_URL}/${lang}/advisories`,
      languages: {
        mr: `${SITE_URL}/mr/advisories`,
        hi: `${SITE_URL}/hi/advisories`,
        en: `${SITE_URL}/en/advisories`,
      },
    },
  };
}

export default async function AdvisoriesPage({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const t = DICTIONARIES[lang].advisories;
  const items = await fetchPublicAdvisories(lang);

  return (
    <section className="section">
      <div className="container">
        <div className="split-grid" style={{ marginBottom: 24 }}>
          <div>
            <h1 style={{ fontSize: "clamp(1.8rem, 3.4vw, 2.55rem)", margin: "0 0 10px" }}>{t.title}</h1>
            <p className="muted" style={{ margin: 0 }}>{t.subtitle}</p>
          </div>
          <div className="visual-frame" style={{ maxHeight: 220 }}>
            <img
              src="/images/advisory-landscape-3d.webp"
              alt={t.title}
              width={1200}
              height={675}
              style={{ objectFit: "cover", height: "100%", width: "100%" }}
            />
          </div>
        </div>
        <div className="notice" style={{ marginBottom: 20 }}>
          {t.safetyNote}
        </div>
        {items.length === 0 ? (
          <div className="card">
            <p className="muted">{t.empty}</p>
          </div>
        ) : (
          <div className="grid">
            {items.map((a) => (
              <article className="card card-interactive" key={a.id}>
                <span className="pill" style={{ marginBottom: 8 }}>
                  {a.crop_name} · {a.disease_name}
                </span>
                <h3>{a.title}</h3>
                <p style={{ whiteSpace: "pre-line" }}>{a.content}</p>
                {a.safety_note && (
                  <p className="muted" style={{ marginTop: 10 }}>
                    {a.safety_note}
                  </p>
                )}
              </article>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
