"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { DICTIONARIES, Locale, LOCALES } from "@/lib/i18n";

export function SiteHeader({ locale }: { locale: Locale }) {
  const t = DICTIONARIES[locale];
  const pathname = usePathname() ?? `/${locale}`;
  const [mobileOpen, setMobileOpen] = useState(false);

  const platformLabel =
    locale === "mr" ? "व्यासपीठ" : locale === "hi" ? "प्लेटफ़ॉर्म" : "Platform";

  const navItems = [
    { href: `/${locale}`, label: t.nav.home, exact: true },
    { href: `/${locale}/features`, label: platformLabel, exact: false },
    { href: `/${locale}/diseases`, label: t.nav.diseases, exact: false },
    { href: `/${locale}/blog`, label: t.nav.blog, exact: false },
    { href: `/${locale}/advisories`, label: t.nav.advisories, exact: false },
    { href: `/${locale}/about`, label: t.nav.about, exact: false },
    { href: `/${locale}/contact`, label: t.nav.contact, exact: false },
  ];

  function isActive(href: string, exact: boolean): boolean {
    if (exact) return pathname === href || pathname === `${href}/`;
    return pathname === href || pathname.startsWith(`${href}/`);
  }

  function switchHref(target: Locale): string {
    const parts = pathname.split("/");
    if (parts.length > 1 && (LOCALES as readonly string[]).includes(parts[1])) {
      parts[1] = target;
      return parts.join("/") || `/${target}`;
    }
    return `/${target}`;
  }

  return (
    <header className="site-header">
      <div className="container header-inner">
        <Link className="brand" href={`/${locale}`} onClick={() => setMobileOpen(false)}>
          <img
            src="/brand/logo-primary.png"
            alt="CropDoctor AI"
            className="brand-logo"
            width={160}
            height={36}
          />
        </Link>

        <nav className="desktop-nav" aria-label="Main navigation">
          {navItems.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={`nav-link ${isActive(item.href, item.exact) ? "nav-link-active" : ""}`}
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="header-actions">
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

          <Link className="btn-outline btn-sm header-cta-desktop" href={`/${locale}/login`}>
            {locale === "mr" ? "लॉगिन" : locale === "hi" ? "लॉगिन" : "Sign In"}
          </Link>

          <Link className="btn btn-sm header-cta-desktop" href={`/${locale}/download`}>
            {t.nav.download}
          </Link>

          <button
            type="button"
            className="mobile-menu-btn"
            aria-label={mobileOpen ? "Close navigation menu" : "Open navigation menu"}
            aria-expanded={mobileOpen}
            onClick={() => setMobileOpen((prev) => !prev)}
          >
            {mobileOpen ? (
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
                <path d="M18 6L6 18M6 6l12 12" />
              </svg>
            ) : (
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
                <path d="M4 7h16M4 12h16M4 17h16" />
              </svg>
            )}
          </button>
        </div>
      </div>

      <div className={`mobile-drawer ${mobileOpen ? "open" : ""}`}>
        <nav className="mobile-nav-list" aria-label="Mobile navigation">
          {navItems.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={isActive(item.href, item.exact) ? "active" : undefined}
              onClick={() => setMobileOpen(false)}
            >
              {item.label}
            </Link>
          ))}
        </nav>
        <div style={{ display: "grid", gap: 10 }}>
          <Link
            className="btn-outline"
            style={{ width: "100%" }}
            href={`/${locale}/login`}
            onClick={() => setMobileOpen(false)}
          >
            {locale === "mr" ? "लॉगिन" : locale === "hi" ? "लॉगिन" : "Sign In"}
          </Link>
          <Link
            className="btn"
            style={{ width: "100%" }}
            href={`/${locale}/download`}
            onClick={() => setMobileOpen(false)}
          >
            {t.nav.download}
          </Link>
        </div>
      </div>
    </header>
  );
}
