import type { Metadata } from "next";
import { Noto_Sans_Devanagari, Plus_Jakarta_Sans } from "next/font/google";
import { DICTIONARIES, DEFAULT_LOCALE, SITE_URL } from "@/lib/i18n";
import "./globals.css";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-sans",
  display: "swap",
});

const notoDevanagari = Noto_Sans_Devanagari({
  subsets: ["devanagari"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-devanagari",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: DICTIONARIES[DEFAULT_LOCALE].seo.siteTitle,
  description: DICTIONARIES[DEFAULT_LOCALE].seo.siteDescription,
  icons: {
    icon: "/brand/symbol.png",
    apple: "/brand/app-icon.png",
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang={DEFAULT_LOCALE} className={`${plusJakarta.variable} ${notoDevanagari.variable}`}>
      <body>{children}</body>
    </html>
  );
}
