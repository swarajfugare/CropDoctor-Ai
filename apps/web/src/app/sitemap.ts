import type { MetadataRoute } from "next";
import { LOCALES, SITE_URL } from "@/lib/i18n";

const SUBPAGES = [
  "",
  "/features",
  "/diseases",
  "/blog",
  "/advisories",
  "/about",
  "/contact",
  "/download",
  "/privacy",
  "/terms",
];

export default function sitemap(): MetadataRoute.Sitemap {
  const entries: MetadataRoute.Sitemap = [];
  const now = new Date();
  for (const locale of LOCALES) {
    for (const sub of SUBPAGES) {
      entries.push({
        url: `${SITE_URL}/${locale}${sub}`,
        lastModified: now,
        changeFrequency: sub === "" || sub === "/blog" || sub === "/diseases" ? "weekly" : "monthly",
        priority: sub === "" ? (locale === "mr" ? 1.0 : 0.9) : 0.7,
      });
    }
  }
  return entries;
}
