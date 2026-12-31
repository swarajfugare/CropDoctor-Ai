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
  const s = DICTIONARIES[lang].sections;
  return {
    title: `${s.downloadTitle} — CropDoctor AI`,
    description: s.downloadBody,
    alternates: {
      canonical: `${SITE_URL}/${lang}/download`,
      languages: {
        mr: `${SITE_URL}/mr/download`,
        hi: `${SITE_URL}/hi/download`,
        en: `${SITE_URL}/en/download`,
      },
    },
  };
}

export default async function DownloadPage({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const s = DICTIONARIES[lang].sections;

  return (
    <section className="section">
      <div className="container">
        <h1>{s.downloadTitle}</h1>
        <p style={{ maxWidth: 680 }}>{s.downloadBody}</p>
        <div className="notice" style={{ maxWidth: 680, marginTop: 18 }}>
          <strong>{s.downloadUnavailable}</strong>
          <div style={{ marginTop: 6 }}>{s.downloadNote}</div>
        </div>
      </div>
    </section>
  );
}
