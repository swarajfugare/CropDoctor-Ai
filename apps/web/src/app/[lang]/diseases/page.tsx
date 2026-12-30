import Link from "next/link";
import { notFound } from "next/navigation";
import { DICTIONARIES, isLocale } from "@/lib/i18n";
import { fetchPublicDiseases } from "@/lib/publicApi";

export default async function DiseasesPage({
  params,
  searchParams,
}: {
  params: Promise<{ lang: string }>;
  searchParams: Promise<{ q?: string; crop?: string }>;
}) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const sp = await searchParams;
  const t = DICTIONARIES[lang].diseases;
  const data = await fetchPublicDiseases({
    language: lang,
    q: sp.q,
    crop_name: sp.crop,
    limit: 24,
  });

  return (
    <section className="section">
      <div className="container">
        <h1>{t.title}</h1>
        <p className="muted">{t.subtitle}</p>

        <form className="toolbar" method="get" action={`/${lang}/diseases`}>
          <input
            className="input"
            name="q"
            defaultValue={sp.q ?? ""}
            placeholder={t.searchPlaceholder}
          />
          <input
            className="input"
            name="crop"
            defaultValue={sp.crop ?? ""}
            placeholder={t.cropPlaceholder}
            style={{ maxWidth: 200 }}
          />
          <button className="btn" type="submit">
            {t.searchBtn}
          </button>
        </form>

        {data.items.length === 0 ? (
          <div className="card">
            <p className="muted">{t.empty}</p>
            <p className="muted" style={{ marginTop: 8 }}>
              {t.translationMissing}
            </p>
          </div>
        ) : (
          <div className="grid">
            {data.items.map((item) => (
              <div className="card" key={item.id}>
                <span className="pill" style={{ marginBottom: 8 }}>
                  {item.crop_name}
                </span>
                <h3>
                  <Link className="link-primary" href={`/${lang}/diseases/${item.id}`}>
                    {item.disease_name}
                  </Link>
                </h3>
                <p>{item.symptoms}</p>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
