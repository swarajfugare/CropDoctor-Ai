import { notFound } from "next/navigation";
import { DICTIONARIES, isLocale } from "@/lib/i18n";

export default async function PrivacyPage({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const t = DICTIONARIES[lang].legal;

  return (
    <section className="section">
      <div className="container">
        <h1>{t.privacyTitle}</h1>
        <div className="card">
          {t.privacyBody.map((line) => (
            <p key={line} style={{ marginBottom: 12 }}>
              {line}
            </p>
          ))}
        </div>
      </div>
    </section>
  );
}
