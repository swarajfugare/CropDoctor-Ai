import crypto from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { NodeApiConfig } from "../config/env.js";
import {
  AppError,
  ServiceUnavailableError,
  throwSupabaseDbError,
} from "../utils/errors.js";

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

export interface PublicAnnouncementItem {
  id: string;
  slug: string;
  title: string;
  short_description: string;
  full_description: string;
  category: string;
  featured_image: string | null;
  language: "en" | "hi" | "mr";
  priority: "low" | "normal" | "high" | "urgent";
  cta_text: string | null;
  cta_url: string | null;
  start_date: string | null;
  end_date: string | null;
  published_at: string | null;
  created_at: string;
}

export interface ContactCreateInput {
  name: string;
  email: string;
  mobile_number?: string;
  category: "general" | "technical" | "feedback" | "collaboration";
  subject: string;
  message: string;
  language: "en" | "hi" | "mr";
}

export interface ContactCreateResult {
  id: string;
  created_at: string;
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
  listPublishedAnnouncements?(filters: {
    language: "en" | "hi" | "mr";
    limit: number;
    offset: number;
  }): Promise<{ total: number; limit: number; offset: number; items: PublicAnnouncementItem[] }>;
  createContactMessage?(input: ContactCreateInput): Promise<ContactCreateResult>;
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

  async listPublishedAnnouncements(filters: {
    language: "en" | "hi" | "mr";
    limit: number;
    offset: number;
  }): Promise<{ total: number; limit: number; offset: number; items: PublicAnnouncementItem[] }> {
    const sb = this.getAnonClient();
    const { data, error } = await sb
      .from("announcements")
      .select(
        "id, slug, title, short_description, full_description, category, featured_image, language, priority, cta_text, cta_url, start_date, end_date, published_at, created_at",
      )
      .eq("status", "published")
      .eq("language", filters.language)
      .order("published_at", { ascending: false })
      .limit(200);
    if (error) throwSupabaseDbError("announcements", "select", error);
    const nowMs = Date.now();
    const active = ((data as PublicAnnouncementItem[]) ?? []).filter((item) => {
      if (item.start_date) {
        const startMs = Date.parse(item.start_date);
        if (!Number.isNaN(startMs) && startMs > nowMs) return false;
      }
      if (item.end_date) {
        const endMs = Date.parse(item.end_date);
        if (!Number.isNaN(endMs) && endMs < nowMs) return false;
      }
      return true;
    });
    return {
      total: active.length,
      limit: filters.limit,
      offset: filters.offset,
      items: active.slice(filters.offset, filters.offset + filters.limit),
    };
  }

  async createContactMessage(input: ContactCreateInput): Promise<ContactCreateResult> {
    if (!this.cfg.supabaseUrl || !this.cfg.supabaseAnonKey) {
      throw new ServiceUnavailableError(
        "SUPABASE_NOT_CONFIGURED",
        "Supabase client configuration is missing.",
      );
    }

    const dedupeHash = crypto
      .createHash("sha256")
      .update(
        `${input.email.trim().toLowerCase()}|${input.subject.trim().toLowerCase()}|${input.message.trim().toLowerCase()}`,
      )
      .digest("hex");

    const useService = Boolean(this.cfg.supabaseServiceRoleKey);
    const sb = useService
      ? createClient(this.cfg.supabaseUrl, this.cfg.supabaseServiceRoleKey, {
          auth: { persistSession: false, autoRefreshToken: false },
        })
      : this.getAnonClient();

    if (useService) {
      const tenMinsAgo = new Date(Date.now() - 10 * 60 * 1000).toISOString();
      const { data: existing } = await sb
        .from("contact_messages")
        .select("id")
        .eq("dedupe_hash", dedupeHash)
        .gte("created_at", tenMinsAgo)
        .limit(1)
        .maybeSingle();
      if (existing) {
        throw new AppError(
          409,
          "DUPLICATE_CONTACT_SUBMISSION",
          "This exact message was already submitted recently.",
        );
      }
    }

    const id = crypto.randomUUID();
    const { data, error } = await sb
      .from("contact_messages")
      .insert({
        id,
        name: input.name.trim(),
        email: input.email.trim().toLowerCase(),
        mobile_number: input.mobile_number?.trim() || null,
        category: input.category,
        subject: input.subject.trim(),
        message: input.message.trim(),
        language: input.language,
        status: "new",
        is_read: false,
        dedupe_hash: dedupeHash,
        email_notification_status: "pending",
      })
      .select("id, created_at")
      .single();

    if (error) throwSupabaseDbError("contact_messages", "insert", error);
    return {
      id: (data as { id?: string } | null)?.id ?? id,
      created_at: (data as { created_at?: string } | null)?.created_at ?? new Date().toISOString(),
    };
  }
}
