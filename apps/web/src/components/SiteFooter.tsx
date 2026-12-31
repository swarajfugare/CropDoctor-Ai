import Link from "next/link";
import { DICTIONARIES, Locale, LOCALES } from "@/lib/i18n";

export function SiteFooter({ locale }: { locale: Locale }) {
  const t = DICTIONARIES[locale];
  const headings =
    locale === "mr"
      ? { platform: "व्यासपीठ", resources: "ज्ञान व मदत", legal: "कायदेशीर व भाषा", platformLink: "वैशिष्ट्ये" }
      : locale === "hi"
        ? { platform: "प्लेटफ़ॉर्म", resources: "ज्ञान और सहायता", legal: "कानूनी और भाषाएं", platformLink: "विशेषताएं" }
        : { platform: "Platform", resources: "Knowledge & Support", legal: "Legal & Languages", platformLink: "Features" };

  return (
    <footer className="site-footer">
      <div className="container">
        <div className="footer-grid">
          <div>
            <img
              src="/brand/logo-dark.png"
              alt="CropDoctor AI"
              width={168}
              height={38}
              style={{ height: 36, width: "auto", marginBottom: 14, display: "block" }}
            />
            <p style={{ margin: "0 0 10px", color: "#d5e8d9", fontSize: "0.94rem", lineHeight: 1.6 }}>
              {t.footer.tagline}
            </p>
            <p style={{ margin: 0, color: "#9ec0a6", fontSize: "0.84rem", lineHeight: 1.55 }}>
              {t.footer.disclaimer}
            </p>
          </div>

          <div>
            <h3 className="footer-heading">{headings.platform}</h3>
            <ul className="footer-links">
              <li><Link href={`/${locale}`}>{t.nav.home}</Link></li>
              <li><Link href={`/${locale}/features`}>{headings.platformLink}</Link></li>
              <li><Link href={`/${locale}/download`}>{t.nav.download}</Link></li>
              <li><Link href={`/${locale}/about`}>{t.nav.about}</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="footer-heading">{headings.resources}</h3>
            <ul className="footer-links">
              <li><Link href={`/${locale}/diseases`}>{t.nav.diseases}</Link></li>
              <li><Link href={`/${locale}/blog`}>{t.nav.blog}</Link></li>
              <li><Link href={`/${locale}/advisories`}>{t.nav.advisories}</Link></li>
              <li><Link href={`/${locale}/contact`}>{t.nav.contact}</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="footer-heading">{headings.legal}</h3>
            <ul className="footer-links">
              <li><Link href={`/${locale}/privacy`}>{t.footer.privacy}</Link></li>
              <li><Link href={`/${locale}/terms`}>{t.footer.terms}</Link></li>
              {LOCALES.map((code) => (
                <li key={code}>
                  <Link href={`/${code}`} hrefLang={code}>
                    {code === "mr" ? "मराठी (Marathi)" : code === "hi" ? "हिंदी (Hindi)" : "English"}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="footer-bottom">
          <span>© {new Date().getFullYear()} CropDoctor AI</span>
          <span>https://farmer.refixer.in</span>
        </div>
      </div>
    </footer>
  );
}
