import { notFound } from "next/navigation";
import { ContactForm } from "@/components/ContactForm";
import { DICTIONARIES, isLocale } from "@/lib/i18n";

export default async function ContactPage({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const t = DICTIONARIES[lang].contact;

  return (
    <section className="section">
      <div className="container">
        <h1>{t.title}</h1>
        <p className="muted" style={{ marginBottom: 20 }}>
          {t.subtitle}
        </p>
        <ContactForm locale={lang} />
      </div>
    </section>
  );
}
