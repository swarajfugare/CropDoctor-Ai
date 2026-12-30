import { notFound } from "next/navigation";
import { DICTIONARIES, isLocale } from "@/lib/i18n";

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
