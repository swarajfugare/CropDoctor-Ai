import { Locale } from "./i18n";

export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL ??
  (typeof window === "undefined"
    ? `http://127.0.0.1:${process.env.PORT ?? "8001"}/api/v1`
    : "/api/v1");

export interface PublicDiseaseItem {
  id: string;
  crop_name: string;
  disease_name: string;
  symptoms: string;
  prevention: string | null;
  advisory: string | null;
  source_url: string | null;
  reviewed_by: string | null;
  reviewed_at: string | null;
  language: Locale;
  updated_at: string;
}

export interface PaginatedPublicDiseases {
  total: number;
  limit: number;
  offset: number;
  items: PublicDiseaseItem[];
}

export interface PublicBlogItem {
  id: string;
  slug: string;
  language: Locale;
  title: string;
  summary: string | null;
  body: string;
  cover_image: string | null;
  published_at: string | null;
  seo_title: string | null;
  meta_description: string | null;
  updated_at: string;
}

export interface PaginatedPublicBlogs {
  total: number;
  limit: number;
  offset: number;
  items: PublicBlogItem[];
}

export interface PublicAdvisoryItem {
  id: string;
  disease_id: string;
  crop_name: string;
  disease_name: string;
  language: Locale;
  title: string;
  content: string;
  safety_note: string | null;
  region: string | null;
  review_status: string;
  updated_at: string;
}

async function safeGet<T>(path: string, fallback: T, revalidateSeconds = 600): Promise<T> {
  try {
    const res = await fetch(`${API_BASE_URL}${path}`, {
      next: { revalidate: revalidateSeconds },
    });
    if (!res.ok) return fallback;
    return (await res.json()) as T;
  } catch {
    return fallback;
  }
}

export function fetchPublicDiseases(params: {
  language: Locale;
  crop_name?: string;
  q?: string;
  limit?: number;
  offset?: number;
}): Promise<PaginatedPublicDiseases> {
  const qs = new URLSearchParams({ language: params.language });
  if (params.crop_name?.trim()) qs.set("crop_name", params.crop_name.trim());
  if (params.q?.trim()) qs.set("q", params.q.trim());
  if (params.limit !== undefined) qs.set("limit", String(params.limit));
  if (params.offset !== undefined) qs.set("offset", String(params.offset));
  return safeGet(`/public/diseases?${qs.toString()}`, {
    total: 0,
    limit: params.limit ?? 20,
    offset: params.offset ?? 0,
    items: [],
  });
}

export function fetchPublicDiseaseDetail(id: string): Promise<PublicDiseaseItem | null> {
  return safeGet(`/public/diseases/${encodeURIComponent(id)}`, null);
}

export function fetchPublicBlogs(params: {
  language: Locale;
  q?: string;
  limit?: number;
  offset?: number;
}): Promise<PaginatedPublicBlogs> {
  const qs = new URLSearchParams({ language: params.language });
  if (params.q?.trim()) qs.set("q", params.q.trim());
  if (params.limit !== undefined) qs.set("limit", String(params.limit));
  if (params.offset !== undefined) qs.set("offset", String(params.offset));
  return safeGet(`/public/blogs?${qs.toString()}`, {
    total: 0,
    limit: params.limit ?? 12,
    offset: params.offset ?? 0,
    items: [],
  });
}

export function fetchPublicBlogDetail(
  slug: string,
  language: Locale,
): Promise<PublicBlogItem | null> {
  const qs = new URLSearchParams({ language });
  return safeGet(`/public/blogs/${encodeURIComponent(slug)}?${qs.toString()}`, null);
}

export function fetchPublicAdvisories(language: Locale): Promise<PublicAdvisoryItem[]> {
  const qs = new URLSearchParams({ language });
  return safeGet(`/advisories?${qs.toString()}`, []);
}

export interface PublicAnnouncementItem {
  id: string;
  slug: string;
  title: string;
  short_description: string;
  full_description: string;
  category: string;
  featured_image: string | null;
  language: Locale;
  priority: "low" | "normal" | "high" | "urgent";
  cta_text: string | null;
  cta_url: string | null;
  published_at: string | null;
}

export function fetchPublicAnnouncements(language: Locale): Promise<{
  total: number;
  items: PublicAnnouncementItem[];
}> {
  const qs = new URLSearchParams({ language, limit: "10" });
  return safeGet(`/public/announcements?${qs.toString()}`, { total: 0, items: [] });
}
