import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { DICTIONARIES, isLocale, SITE_URL } from "@/lib/i18n";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string }>;
}): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  const t = DICTIONARIES[lang].legal;
  return {
    title: `${t.privacyTitle} — CropDoctor AI`,
    description: t.privacyBody[0],
    alternates: {
      canonical: `${SITE_URL}/${lang}/privacy`,
      languages: {
        mr: `${SITE_URL}/mr/privacy`,
        hi: `${SITE_URL}/hi/privacy`,
        en: `${SITE_URL}/en/privacy`,
      },
    },
  };
}

export default async function PrivacyPage({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const dict = DICTIONARIES[lang];
  const t = dict.legal;

  const sideTitle =
    lang === "mr" ? "संबंधित माहिती" : lang === "hi" ? "संबंधित जानकारी" : "Related Links";

  return (
    <section className="section">
      <div className="container">
        <span className="pill" style={{ marginBottom: 10 }}>CropDoctor AI</span>
        <h1 style={{ fontSize: "clamp(1.8rem, 3.4vw, 2.5rem)", margin: "0 0 22px" }}>
          {t.privacyTitle}
        </h1>

        <div className="legal-grid">
          <article className="card" style={{ display: "grid", gap: 16 }}>
            {t.privacyBody.map((line, idx) => (
              <div
                key={line}
                style={{
                  paddingBottom: idx < t.privacyBody.length - 1 ? 14 : 0,
                  borderBottom: idx < t.privacyBody.length - 1 ? "1px solid var(--border)" : "none",
                }}
              >
                <span className="pill" style={{ marginBottom: 8 }}>0{idx + 1}</span>
                <p style={{ margin: 0, lineHeight: 1.75, fontSize: "1.01rem" }}>{line}</p>
              </div>
            ))}
          </article>

          <aside className="card" style={{ display: "grid", gap: 12 }}>
            <h2 style={{ margin: 0, fontSize: "1.15rem" }}>{sideTitle}</h2>
            <p className="muted" style={{ margin: 0 }}>{dict.footer.disclaimer}</p>
            <div style={{ display: "grid", gap: 8 }}>
              <Link className="btn-outline btn-sm" href={`/${lang}/terms`}>{dict.footer.terms}</Link>
              <Link className="btn-outline btn-sm" href={`/${lang}/contact`}>{dict.nav.contact}</Link>
              <Link className="btn btn-sm" href={`/${lang}/about`}>{dict.nav.about}</Link>
            </div>
          </aside>
        </div>
      </div>
    </section>
  );
}
