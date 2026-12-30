import { notFound } from "next/navigation";
import { DICTIONARIES, isLocale } from "@/lib/i18n";

export default async function TermsPage({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const t = DICTIONARIES[lang].legal;

  return (
    <section className="section">
      <div className="container">
        <h1>{t.termsTitle}</h1>
        <div className="card">
          {t.termsBody.map((line) => (
            <p key={line} style={{ marginBottom: 12 }}>
              {line}
            </p>
          ))}
        </div>
      </div>
    </section>
  );
}
