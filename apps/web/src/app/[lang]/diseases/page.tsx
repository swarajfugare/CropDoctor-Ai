import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { DICTIONARIES, isLocale, SITE_URL } from "@/lib/i18n";
import { fetchPublicDiseases } from "@/lib/publicApi";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string }>;
}): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  const t = DICTIONARIES[lang].diseases;
  return {
    title: `${t.title} — CropDoctor AI`,
    description: t.subtitle,
    alternates: {
      canonical: `${SITE_URL}/${lang}/diseases`,
      languages: {
        mr: `${SITE_URL}/mr/diseases`,
        hi: `${SITE_URL}/hi/diseases`,
        en: `${SITE_URL}/en/diseases`,
      },
    },
  };
}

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
  const dict = DICTIONARIES[lang];
  const t = dict.diseases;
  const data = await fetchPublicDiseases({
    language: lang,
    q: sp.q,
    crop_name: sp.crop,
    limit: 24,
  });

  return (
    <section className="section">
      <div className="container">
        <div className="split-grid" style={{ marginBottom: 28 }}>
          <div>
            <h1 style={{ fontSize: "clamp(1.8rem, 3.4vw, 2.55rem)", margin: "0 0 10px" }}>{t.title}</h1>
            <p className="muted" style={{ margin: 0 }}>{t.subtitle}</p>
          </div>
          <div className="visual-frame" style={{ maxHeight: 230 }}>
            <img
              src="/images/disease-botanical-3d.webp"
              alt={t.title}
              width={900}
              height={675}
              style={{ objectFit: "cover", height: "100%", width: "100%" }}
            />
          </div>
        </div>

        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 14 }}>
          <Link
            className={!sp.crop ? "btn" : "btn-outline"}
            style={{ padding: "6px 12px", fontSize: "0.85rem" }}
            href={`/${lang}/diseases`}
          >
            {dict.sections.viewAll}
          </Link>
          {dict.supportedCrops.map((crop) => {
            const active = sp.crop?.toLowerCase() === crop.toLowerCase();
            return (
              <Link
                key={crop}
                className={active ? "btn" : "btn-outline"}
                style={{ padding: "6px 12px", fontSize: "0.85rem" }}
                href={`/${lang}/diseases?crop=${encodeURIComponent(crop)}`}
              >
                {crop}
              </Link>
            );
          })}
        </div>

        <form className="toolbar" method="get" action={`/${lang}/diseases`}>
          <input
            className="input"
            name="q"
            defaultValue={sp.q ?? ""}
            placeholder={t.searchPlaceholder}
            aria-label={t.searchPlaceholder}
          />
          <input
            className="input"
            name="crop"
            defaultValue={sp.crop ?? ""}
            placeholder={t.cropPlaceholder}
            aria-label={t.cropPlaceholder}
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
              <article className="card card-interactive" key={item.id}>
                <span className="pill" style={{ marginBottom: 8 }}>
                  {item.crop_name}
                </span>
                <h3>
                  <Link className="link-primary" href={`/${lang}/diseases/${item.id}`}>
                    {item.disease_name}
                  </Link>
                </h3>
                <p>{item.symptoms}</p>
              </article>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
