import { createClient } from "@supabase/supabase-js";
import { NodeApiConfig } from "../config/env.js";
import { ServiceUnavailableError, throwSupabaseDbError } from "../utils/errors.js";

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
  language: "en" | "hi" | "mr";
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
  language: "en" | "hi" | "mr";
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

export interface PublicRepository {
  listPublishedDiseases(filters: {
    language: "en" | "hi" | "mr";
    crop_name?: string;
    q?: string;
    limit: number;
    offset: number;
  }): Promise<PaginatedPublicDiseases>;
  getPublishedDiseaseById(diseaseId: string): Promise<PublicDiseaseItem | null>;
  listPublishedBlogs(filters: {
    language: "en" | "hi" | "mr";
    q?: string;
    limit: number;
    offset: number;
  }): Promise<PaginatedPublicBlogs>;
  getPublishedBlogBySlug(slug: string, language: "en" | "hi" | "mr"): Promise<PublicBlogItem | null>;
}

const PUBLIC_DISEASE_COLS =
  "id, crop_name, disease_name, symptoms, prevention, advisory, source_url, reviewed_by, reviewed_at, language, updated_at";
const PUBLIC_BLOG_COLS =
  "id, slug, language, title, summary, body, cover_image, published_at, seo_title, meta_description, updated_at";

export class SupabasePublicRepository implements PublicRepository {
  constructor(private readonly cfg: NodeApiConfig) {}

  private getAnonClient() {
    if (!this.cfg.supabaseUrl || !this.cfg.supabaseAnonKey) {
      throw new ServiceUnavailableError(
        "SUPABASE_NOT_CONFIGURED",
        "Supabase client configuration is missing.",
      );
    }
    return createClient(this.cfg.supabaseUrl, this.cfg.supabaseAnonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }

  async listPublishedDiseases(filters: {
    language: "en" | "hi" | "mr";
    crop_name?: string;
    q?: string;
    limit: number;
    offset: number;
  }): Promise<PaginatedPublicDiseases> {
    const sb = this.getAnonClient();
    let q = sb
      .from("disease_knowledge")
      .select(PUBLIC_DISEASE_COLS, { count: "exact" })
      .eq("is_published", true)
      .eq("language", filters.language);

    if (filters.crop_name?.trim()) {
      q = q.ilike("crop_name", `%${filters.crop_name.trim()}%`);
    }
    if (filters.q?.trim()) {
      const term = `%${filters.q.trim()}%`;
      q = q.or(`crop_name.ilike.${term},disease_name.ilike.${term},symptoms.ilike.${term}`);
    }

    const { data, count, error } = await q
      .order("updated_at", { ascending: false })
      .range(filters.offset, filters.offset + filters.limit - 1);
    if (error) throwSupabaseDbError("disease_knowledge", "select", error);

    return {
      total: count ?? 0,
      limit: filters.limit,
      offset: filters.offset,
      items: (data as PublicDiseaseItem[]) ?? [],
    };
  }

  async getPublishedDiseaseById(diseaseId: string): Promise<PublicDiseaseItem | null> {
    const sb = this.getAnonClient();
    const { data, error } = await sb
      .from("disease_knowledge")
      .select(PUBLIC_DISEASE_COLS)
      .eq("id", diseaseId)
      .eq("is_published", true)
      .maybeSingle();
    if (error) throwSupabaseDbError("disease_knowledge", "select", error);
    return (data as PublicDiseaseItem | null) ?? null;
  }

  async listPublishedBlogs(filters: {
    language: "en" | "hi" | "mr";
    q?: string;
    limit: number;
    offset: number;
  }): Promise<PaginatedPublicBlogs> {
    const sb = this.getAnonClient();
    let q = sb
      .from("blog_posts")
      .select(PUBLIC_BLOG_COLS, { count: "exact" })
      .eq("status", "published")
      .eq("language", filters.language);

    if (filters.q?.trim()) {
      const term = `%${filters.q.trim()}%`;
      q = q.or(`title.ilike.${term},summary.ilike.${term}`);
    }

    const { data, count, error } = await q
      .order("published_at", { ascending: false })
      .range(filters.offset, filters.offset + filters.limit - 1);
    if (error) throwSupabaseDbError("blog_posts", "select", error);

    return {
      total: count ?? 0,
      limit: filters.limit,
      offset: filters.offset,
      items: (data as PublicBlogItem[]) ?? [],
    };
  }

  async getPublishedBlogBySlug(
    slug: string,
    language: "en" | "hi" | "mr",
  ): Promise<PublicBlogItem | null> {
    const sb = this.getAnonClient();
    const { data, error } = await sb
      .from("blog_posts")
      .select(PUBLIC_BLOG_COLS)
      .eq("slug", slug.trim().toLowerCase())
      .eq("language", language)
      .eq("status", "published")
      .maybeSingle();
    if (error) throwSupabaseDbError("blog_posts", "select", error);
    return (data as PublicBlogItem | null) ?? null;
  }
}
