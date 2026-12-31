"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { DICTIONARIES, Locale, LOCALES } from "@/lib/i18n";

export function SiteHeader({ locale }: { locale: Locale }) {
  const t = DICTIONARIES[locale];
  const pathname = usePathname() ?? `/${locale}`;

  function switchHref(target: Locale): string {
    const parts = pathname.split("/");
    if (parts.length > 1 && (LOCALES as readonly string[]).includes(parts[1])) {
      parts[1] = target;
      return parts.join("/") || `/${target}`;
    }
    return `/${target}`;
  }

  return (
    <header className="header">
      <div className="container header-inner">
        <Link className="brand" href={`/${locale}`}>
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <rect width="24" height="24" rx="7" fill="currentColor" />
            <path d="M17 7C11.5 7 7.5 10.5 7.5 16.5C13.5 16.5 17 12.5 17 7Z" fill="#84cc16" />
            <path d="M7.5 16.5L13 11" stroke="#14532d" strokeWidth="1.8" strokeLinecap="round" />
          </svg>
          <span>CropDoctor AI</span>
        </Link>

        <nav className="nav" aria-label="Main navigation">
          <Link href={`/${locale}`}>{t.nav.home}</Link>
          <Link href={`/${locale}/features`}>{t.sections.featuresTitle.split(" ")[0]}</Link>
          <Link href={`/${locale}/diseases`}>{t.nav.diseases}</Link>
          <Link href={`/${locale}/blog`}>{t.nav.blog}</Link>
          <Link href={`/${locale}/advisories`}>{t.nav.advisories}</Link>
          <Link href={`/${locale}/about`}>{t.nav.about}</Link>
          <Link href={`/${locale}/contact`}>{t.nav.contact}</Link>
          <Link href={`/${locale}/download`}>{t.nav.download}</Link>
        </nav>

        <div className="lang-switch" aria-label="Language switcher">
          {LOCALES.map((code) => (
            <Link
              key={code}
              href={switchHref(code)}
              className={code === locale ? "active" : undefined}
              hrefLang={code}
            >
              {code === "mr" ? "मराठी" : code === "hi" ? "हिंदी" : "EN"}
            </Link>
          ))}
        </div>
      </div>
    </header>
  );
}
