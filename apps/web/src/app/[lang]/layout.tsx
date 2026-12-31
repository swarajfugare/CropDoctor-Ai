import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { DICTIONARIES, isLocale, LOCALES, SITE_URL } from "@/lib/i18n";

export function generateStaticParams() {
  return LOCALES.map((lang) => ({ lang }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string }>;
}): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  const t = DICTIONARIES[lang];
  return {
    title: t.seo.siteTitle,
    description: t.seo.siteDescription,
    alternates: {
      canonical: `${SITE_URL}/${lang}`,
      languages: {
        mr: `${SITE_URL}/mr`,
        hi: `${SITE_URL}/hi`,
        en: `${SITE_URL}/en`,
      },
    },
    openGraph: {
      title: t.seo.siteTitle,
      description: t.seo.siteDescription,
      url: `${SITE_URL}/${lang}`,
      siteName: "CropDoctor AI",
      locale: lang === "mr" ? "mr_IN" : lang === "hi" ? "hi_IN" : "en_IN",
      type: "website",
    },
    twitter: {
      card: "summary_large_image",
      title: t.seo.siteTitle,
      description: t.seo.siteDescription,
    },
  };
}

export default async function LocaleLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const orgJsonLd = {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: "CropDoctor AI",
    url: SITE_URL,
  };
  const siteJsonLd = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: "CropDoctor AI",
    url: `${SITE_URL}/${lang}`,
    inLanguage: lang,
  };
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify([orgJsonLd, siteJsonLd]) }}
      />
      <SiteHeader locale={lang} />
      <main>{children}</main>
      <SiteFooter locale={lang} />
    </>
  );
}
