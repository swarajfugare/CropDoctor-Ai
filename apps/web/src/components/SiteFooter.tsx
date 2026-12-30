import Link from "next/link";
import { DICTIONARIES, Locale } from "@/lib/i18n";

export function SiteFooter({ locale }: { locale: Locale }) {
  const t = DICTIONARIES[locale];
  return (
    <footer className="footer">
      <div className="container footer-inner">
        <div>
          <strong>CropDoctor AI</strong>
          <div className="muted">{t.footer.tagline}</div>
          <div className="muted">{t.footer.disclaimer}</div>
        </div>
        <div style={{ display: "flex", gap: 16, flexWrap: "wrap" }}>
          <Link className="link-primary" href={`/${locale}/privacy`}>
            {t.footer.privacy}
          </Link>
          <Link className="link-primary" href={`/${locale}/terms`}>
            {t.footer.terms}
          </Link>
        </div>
      </div>
    </footer>
  );
}
