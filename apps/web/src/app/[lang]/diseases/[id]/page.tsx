import Link from "next/link";
import { notFound } from "next/navigation";
import { DICTIONARIES, isLocale } from "@/lib/i18n";
import { fetchPublicDiseaseDetail } from "@/lib/publicApi";

export default async function DiseaseDetailPage({
  params,
}: {
  params: Promise<{ lang: string; id: string }>;
}) {
  const { lang, id } = await params;
  if (!isLocale(lang)) notFound();
  const t = DICTIONARIES[lang].diseases;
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

  return (
    <section className="section">
      <div className="container">
        <Link className="link-primary" href={`/${lang}/diseases`}>
          {t.back}
        </Link>
        <article className="card" style={{ marginTop: 16 }}>
          <span className="pill" style={{ marginBottom: 10 }}>
            {item.crop_name}
          </span>
          <h1 style={{ margin: "0 0 12px" }}>{item.disease_name}</h1>
          <h3>{t.symptoms}</h3>
          <p>{item.symptoms}</p>
          {item.prevention && (
            <>
              <h3 style={{ marginTop: 18 }}>{t.prevention}</h3>
              <p>{item.prevention}</p>
            </>
          )}
          {item.advisory && (
            <>
              <h3 style={{ marginTop: 18 }}>{t.guidance}</h3>
              <p>{item.advisory}</p>
            </>
          )}
          <div className="muted" style={{ marginTop: 20 }}>
            {item.reviewed_by && (
              <div>
                {t.reviewedBy}: {item.reviewed_by}
              </div>
            )}
            {item.source_url && (
              <div>
                {t.source}:{" "}
                <a className="link-primary" href={item.source_url} rel="noreferrer" target="_blank">
                  {item.source_url}
                </a>
              </div>
            )}
          </div>
        </article>
      </div>
    </section>
  );
}
