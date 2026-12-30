import type { Metadata } from "next";
import { DICTIONARIES, DEFAULT_LOCALE, SITE_URL } from "@/lib/i18n";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: DICTIONARIES[DEFAULT_LOCALE].seo.siteTitle,
  description: DICTIONARIES[DEFAULT_LOCALE].seo.siteDescription,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang={DEFAULT_LOCALE}>
      <body>{children}</body>
    </html>
  );
}
