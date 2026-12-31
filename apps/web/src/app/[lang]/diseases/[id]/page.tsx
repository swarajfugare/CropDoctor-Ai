import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { DICTIONARIES, isLocale, SITE_URL } from "@/lib/i18n";
import { fetchPublicDiseaseDetail, fetchPublicDiseases } from "@/lib/publicApi";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string; id: string }>;
}): Promise<Metadata> {
  const { lang, id } = await params;
  if (!isLocale(lang)) return {};
  const item = await fetchPublicDiseaseDetail(id);
  if (!item || item.language !== lang) return {};
  return {
    title: `${item.disease_name} (${item.crop_name}) — CropDoctor AI`,
    description: item.symptoms.slice(0, 155),
    alternates: { canonical: `${SITE_URL}/${lang}/diseases/${item.id}` },
    openGraph: {
      title: `${item.disease_name} (${item.crop_name})`,
      description: item.symptoms.slice(0, 155),
      url: `${SITE_URL}/${lang}/diseases/${item.id}`,
      type: "article",
    },
  };
}

export default async function DiseaseDetailPage({
  params,
}: {
  params: Promise<{ lang: string; id: string }>;
}) {
  const { lang, id } = await params;
  if (!isLocale(lang)) notFound();
  const dict = DICTIONARIES[lang];
  const t = dict.diseases;
  const item = await fetchPublicDiseaseDetail(id);
  if (!item || item.language !== lang) {
    return (
      <section className="section">
        <div className="container">
          <Link className="link-primary" href={`/${lang}/diseases`}>
            {t.back}
          </Link>
          <div className="card" style={{ marginTop: 16 }}>
            <p className="muted">{t.translationMissing}</p>
          </div>
        </div>
      </section>
    );
  }

  const related = await fetchPublicDiseases({
    language: lang,
    crop_name: item.crop_name,
    limit: 4,
  });
  const relatedItems = related.items.filter((r) => r.id !== item.id).slice(0, 3);

  const breadcrumbJsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: dict.nav.home, item: `${SITE_URL}/${lang}` },
      { "@type": "ListItem", position: 2, name: t.title, item: `${SITE_URL}/${lang}/diseases` },
      { "@type": "ListItem", position: 3, name: item.disease_name, item: `${SITE_URL}/${lang}/diseases/${item.id}` },
    ],
  };

  return (
    <section className="section">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }}
      />
      <div className="container">
        <Link className="link-primary" href={`/${lang}/diseases`}>
          {t.back}
        </Link>
        <article className="card" style={{ marginTop: 16, maxWidth: 820 }}>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 10 }}>
            <span className="pill">{item.crop_name}</span>
            {item.reviewed_by && <span className="pill">{t.reviewedBy}: {item.reviewed_by}</span>}
          </div>
          <h1 style={{ margin: "0 0 12px" }}>{item.disease_name}</h1>
          <h2>{t.symptoms}</h2>
          <p>{item.symptoms}</p>
          {item.prevention && (
            <>
              <h2 style={{ marginTop: 18 }}>{t.prevention}</h2>
              <p>{item.prevention}</p>
            </>
          )}
          {item.advisory && (
            <>
              <h2 style={{ marginTop: 18 }}>{t.guidance}</h2>
              <p>{item.advisory}</p>
            </>
          )}
          <div className="notice" style={{ marginTop: 18 }}>
            <strong>{dict.hero.disclaimerTitle}</strong> {dict.hero.disclaimerBody}
          </div>
          {item.source_url && (
            <div className="muted" style={{ marginTop: 16 }}>
              {t.source}:{" "}
              <a className="link-primary" href={item.source_url} rel="noreferrer" target="_blank">
                {item.source_url}
              </a>
            </div>
          )}
        </article>

        {relatedItems.length > 0 && (
          <div style={{ marginTop: 28 }}>
            <h2>{item.crop_name} — {t.title}</h2>
            <div className="grid">
              {relatedItems.map((rel) => (
                <article className="card" key={rel.id}>
                  <h3>
                    <Link className="link-primary" href={`/${lang}/diseases/${rel.id}`}>
                      {rel.disease_name}
                    </Link>
                  </h3>
                  <p>{rel.symptoms}</p>
                </article>
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
