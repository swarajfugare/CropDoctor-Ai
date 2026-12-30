import { notFound } from "next/navigation";
import { DICTIONARIES, isLocale } from "@/lib/i18n";

export default async function AboutPage({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const t = DICTIONARIES[lang].about;
  const features = DICTIONARIES[lang].features;

  return (
    <section className="section">
      <div className="container">
        <h1>{t.title}</h1>
        <p style={{ maxWidth: 740 }}>{t.intro}</p>
        <h2 style={{ marginTop: 32 }}>{t.principlesTitle}</h2>
        <div className="card" style={{ marginBottom: 28 }}>
          <ul style={{ margin: 0, paddingLeft: 20 }}>
            {t.principles.map((p) => (
              <li key={p} style={{ marginBottom: 8 }}>
                {p}
              </li>
            ))}
          </ul>
        </div>
        <h2>{DICTIONARIES[lang].sections.featuresTitle}</h2>
        <div className="grid">
          {features.map((f) => (
            <div className="card" key={f.title}>
              <h3>{f.title}</h3>
              <p>{f.body}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
