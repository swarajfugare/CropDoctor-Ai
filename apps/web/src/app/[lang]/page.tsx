import Link from "next/link";
import { notFound } from "next/navigation";
import { DICTIONARIES, isLocale } from "@/lib/i18n";
import { fetchPublicBlogs } from "@/lib/publicApi";

export default async function HomePage({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const t = DICTIONARIES[lang];
  const blogs = await fetchPublicBlogs({ language: lang, limit: 3 });

  return (
    <>
      <section className="hero">
        <div className="container">
          <span className="eyebrow">{t.hero.eyebrow}</span>
          <h1>{t.hero.title}</h1>
          <p>{t.hero.subtitle}</p>
          <div className="cta-row">
            <Link className="btn" href={`/${lang}/download`}>
              {t.hero.ctaDownload}
            </Link>
            <Link className="btn-outline" href={`/${lang}/diseases`}>
              {t.hero.ctaDiseases}
            </Link>
          </div>
          <div className="notice">
            <strong>{t.hero.disclaimerTitle}</strong> {t.hero.disclaimerBody}
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <h2>{t.sections.featuresTitle}</h2>
          <div className="grid">
            {t.features.map((f) => (
              <div className="card" key={f.title}>
                <h3>{f.title}</h3>
                <p>{f.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="section" style={{ background: "var(--surface)", borderTop: "1px solid var(--border)", borderBottom: "1px solid var(--border)" }}>
        <div className="container">
          <h2>{t.sections.howItWorksTitle}</h2>
          <div className="grid">
            {t.steps.map((s) => (
              <div className="card" key={s.num}>
                <div className="step-num">{s.num}</div>
                <h3>{s.title}</h3>
                <p>{s.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <h2>{t.sections.supportedCropsTitle}</h2>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginBottom: 10 }}>
            {t.supportedCrops.map((crop) => (
              <span className="pill" key={crop}>
                {crop}
              </span>
            ))}
          </div>
          <p className="muted">{t.sections.supportedCropsNote}</p>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10, marginBottom: 14 }}>
            <h2 style={{ margin: 0 }}>{t.sections.latestBlogsTitle}</h2>
            <Link className="link-primary" href={`/${lang}/blog`}>
              {t.sections.viewAll} →
            </Link>
          </div>
          {blogs.items.length === 0 ? (
            <div className="card">
              <p className="muted">{t.blog.empty}</p>
            </div>
          ) : (
            <div className="grid">
              {blogs.items.map((post) => (
                <div className="card" key={post.id}>
                  <h3>
                    <Link className="link-primary" href={`/${lang}/blog/${post.slug}`}>
                      {post.title}
                    </Link>
                  </h3>
                  <p>{post.summary ?? ""}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="card">
            <h2 style={{ marginTop: 0 }}>{t.sections.downloadTitle}</h2>
            <p className="muted">{t.sections.downloadBody}</p>
            <div className="notice" style={{ marginTop: 14 }}>
              <strong>{t.sections.downloadUnavailable}</strong>
              <div>{t.sections.downloadNote}</div>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
