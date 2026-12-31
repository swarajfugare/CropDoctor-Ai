import crypto from "node:crypto";
import { NodeApiConfig } from "../config/env.js";
import {
  AdminFarmerUpdateInput,
  AdminSelfUpdateInput,
  AdvisoryCreateInput,
  AdvisoryUpdateInput,
  AnnouncementCreateInput,
  AnnouncementUpdateInput,
  BlogCreateInput,
  BlogUpdateInput,
  ContactMessageUpdateInput,
  DiseaseCreateInput,
  DiseaseUpdateInput,
  ScanReviewInput,
} from "../schemas/api.js";
import { StorageService } from "../services/storageService.js";
import {
  AppError,
  ConflictError,
  NotFoundError,
  ServiceUnavailableError,
  ValidationError,
} from "../utils/errors.js";
import { createUserSupabaseClient } from "./supabaseClient.js";

const SIGNED_URL_EXPIRY_SECONDS = 900;
const BLOG_SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const ACTION_TO_REVIEW_STATUS: Record<string, string> = {
  confirm_prediction: "reviewed",
  correct_classification: "reviewed",
  mark_inconclusive: "flagged",
  flag_poor_quality: "flagged",
  request_rescan: "pending_review",
};

const ADVISORY_TRANSITIONS: Record<string, Set<string>> = {
  draft: new Set(["draft", "under_review", "archived"]),
  under_review: new Set(["under_review", "draft", "approved", "archived"]),
  approved: new Set(["approved", "draft", "under_review", "archived"]),
  archived: new Set(["archived", "draft"]),
};

export interface AdminOverviewResult {
  total_farmers: number;
  total_farms: number;
  total_plots: number;
  total_crops: number;
  total_scans: number;
  pending_scan_reviews: number;
  published_diseases: number;
  approved_advisories: number;
  ai_model_ready: boolean;
  model_version: string | null;
}

export interface AuditLogItemResult {
  id: string;
  admin_id: string | null;
  action: string;
  target_type: string;
  target_id: string | null;
  metadata: Record<string, unknown>;
  created_at: string;
}

export interface AdminAnalyticsResult {
  date_from: string | null;
  date_to: string | null;
  summary: {
    new_farmers: number;
    new_farms: number;
    scans_in_range: number;
    pending_reviews_in_range: number;
    reviewed_scans_in_range: number;
    flagged_scans_in_range: number;
    low_confidence_scans_in_range: number;
  };
  scans_by_day: Array<{ date: string; count: number }>;
  farmers_by_day: Array<{ date: string; count: number }>;
  scans_by_confidence: Array<{ bucket: string; count: number }>;
  expenses_by_month: Array<{ month: string; total_inr: number }>;
  scans_by_review_status: Array<{ status: string; count: number }>;
  top_predicted_issues: Array<{ issue: string; count: number }>;
  top_crops: Array<{ crop_name: string; count: number }>;
  farmers_by_language: Array<{ language: string; count: number }>;
  farms_by_state: Array<{ state: string; count: number }>;
}

export interface AdminAiMonitoringResult {
  total_scans: number;
  scans_last_24h: number;
  scans_last_7d: number;
  low_confidence_count: number;
  low_confidence_rate_pct: number;
  reviewed_count: number;
  pending_review_count: number;
  flagged_count: number;
  models_in_use: Array<{ model_version: string; count: number }>;
}

export interface AdminLifecycleAnalyticsResult {
  active_crops: number;
  harvested_crops: number;
  crops_by_status: Array<{ status: string; count: number }>;
  crops_by_stage: Array<{ stage: string; count: number }>;
  total_activities: number;
  activities_by_type: Array<{ activity_type: string; count: number }>;
  total_platform_income: number;
  total_platform_expenses: number;
  currency: string;
}

export interface AdminRepository {
  getOverview(accessToken: string): Promise<AdminOverviewResult>;
  updateAdminSelf(
    accessToken: string,
    adminId: string,
    payload: AdminSelfUpdateInput,
  ): Promise<unknown>;
  listAuditLogs(
    accessToken: string,
    limit: number,
    filters?: { action?: string; target_type?: string },
  ): Promise<AuditLogItemResult[]>;
  listFarmers(
    accessToken: string,
    filters: { q?: string; is_active?: boolean; limit: number; offset: number },
  ): Promise<{ total: number; limit: number; offset: number; items: unknown[] }>;
  getFarmerDetail(accessToken: string, farmerId: string): Promise<unknown | null>;
  updateFarmer(
    accessToken: string,
    farmerId: string,
    adminId: string,
    payload: AdminFarmerUpdateInput,
  ): Promise<unknown>;
  listFarms(
    accessToken: string,
    filters: { q?: string; limit: number; offset: number },
  ): Promise<{ total: number; limit: number; offset: number; items: unknown[] }>;
  getFarmDetail(accessToken: string, farmId: string): Promise<unknown | null>;
  listPlots(
    accessToken: string,
    filters: {
      q?: string;
      farm_id?: string;
      soil_type?: string;
      irrigation_type?: string;
      limit: number;
      offset: number;
    },
  ): Promise<{ total: number; limit: number; offset: number; items: unknown[] }>;
  listCrops(
    accessToken: string,
    filters: { q?: string; status?: string; plot_id?: string; limit: number; offset: number },
  ): Promise<{ total: number; limit: number; offset: number; items: unknown[] }>;
  getAnalytics(
    accessToken: string,
    filters: { date_from?: string; date_to?: string },
  ): Promise<AdminAnalyticsResult>;
  getAiMonitoring(accessToken: string): Promise<AdminAiMonitoringResult>;
  getLifecycleAnalytics(accessToken: string): Promise<AdminLifecycleAnalyticsResult>;
  recordExportAudit(
    accessToken: string,
    adminId: string,
    exportType: "farmers" | "farms" | "scans",
    rowCount: number,
  ): Promise<void>;
  listScans(
    accessToken: string,
    filters: {
      review_status?: string;
      crop_name?: string;
      predicted_issue?: string;
      q?: string;
      date_from?: string;
      date_to?: string;
      limit: number;
      offset: number;
    },
  ): Promise<{ total: number; limit: number; offset: number; items: unknown[] }>;
  getScanDetail(accessToken: string, scanId: string): Promise<unknown | null>;
  reviewScan(
    accessToken: string,
    scanId: string,
    adminId: string,
    payload: ScanReviewInput,
  ): Promise<unknown>;
  listDiseases(
    accessToken: string,
    filters: {
      language?: string;
      is_published?: boolean;
      crop_name?: string;
      q?: string;
      limit: number;
      offset: number;
    },
  ): Promise<{ total: number; limit: number; offset: number; items: unknown[] }>;
  createDisease(accessToken: string, adminId: string, payload: DiseaseCreateInput): Promise<unknown>;
  getDiseaseDetail(accessToken: string, diseaseId: string): Promise<unknown | null>;
  updateDisease(
    accessToken: string,
    diseaseId: string,
    adminId: string,
    payload: DiseaseUpdateInput,
  ): Promise<unknown>;
  deleteDisease(accessToken: string, diseaseId: string, adminId: string): Promise<void>;
  listAdvisories(
    accessToken: string,
    filters: {
      language?: string;
      review_status?: string;
      disease_id?: string;
      crop_name?: string;
      q?: string;
      limit: number;
      offset: number;
    },
  ): Promise<{ total: number; limit: number; offset: number; items: unknown[] }>;
  createAdvisory(
    accessToken: string,
    adminId: string,
    payload: AdvisoryCreateInput,
  ): Promise<unknown>;
  getAdvisoryDetail(accessToken: string, advisoryId: string): Promise<unknown | null>;
  updateAdvisory(
    accessToken: string,
    advisoryId: string,
    adminId: string,
    payload: AdvisoryUpdateInput,
  ): Promise<unknown>;
  deleteAdvisory(accessToken: string, advisoryId: string, adminId: string): Promise<void>;
  listBlogs(
    accessToken: string,
    filters: { language?: string; status?: string; q?: string; limit: number; offset: number },
  ): Promise<{ total: number; limit: number; offset: number; items: unknown[] }>;
  createBlog(accessToken: string, adminId: string, payload: BlogCreateInput): Promise<unknown>;
  getBlogDetail(accessToken: string, blogId: string): Promise<unknown | null>;
  updateBlog(
    accessToken: string,
    blogId: string,
    adminId: string,
    payload: BlogUpdateInput,
  ): Promise<unknown>;
  deleteBlog(accessToken: string, blogId: string, adminId: string): Promise<void>;
  listContactMessages?(
    accessToken: string,
    filters: {
      status?: string;
      is_read?: boolean;
      date_from?: string;
      date_to?: string;
      q?: string;
      limit: number;
      offset: number;
    },
  ): Promise<{ total: number; limit: number; offset: number; items: unknown[] }>;
  getContactMessageDetail?(accessToken: string, messageId: string): Promise<unknown | null>;
  updateContactMessage?(
    accessToken: string,
    messageId: string,
    adminId: string,
    payload: ContactMessageUpdateInput,
  ): Promise<unknown>;
  deleteContactMessage?(accessToken: string, messageId: string, adminId: string): Promise<void>;
  listAnnouncements?(
    accessToken: string,
    filters: { language?: string; status?: string; q?: string; limit: number; offset: number },
  ): Promise<{ total: number; limit: number; offset: number; items: unknown[] }>;
  createAnnouncement?(
    accessToken: string,
    adminId: string,
    payload: AnnouncementCreateInput,
  ): Promise<unknown>;
  updateAnnouncement?(
    accessToken: string,
    announcementId: string,
    adminId: string,
    payload: AnnouncementUpdateInput,
  ): Promise<unknown>;
  deleteAnnouncement?(accessToken: string, announcementId: string, adminId: string): Promise<void>;
}

function normalizeNullableText(val: string | null | undefined): string | null {
  if (val === undefined || val === null) return null;
  const trimmed = val.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function normalizeSlug(raw: string): string {
  const slug = raw.trim().toLowerCase();
  if (!BLOG_SLUG_RE.test(slug)) {
    throw new ValidationError(
      "slug must contain lowercase letters, numbers, and single hyphens only",
    );
  }
  return slug;
}

function throwAdminDbError(
  table: string,
  operation: string,
  error: { message: string; code?: string },
): never {
  const lower = error.message.toLowerCase();
  if (lower.includes("fetch failed") || lower.includes("network")) {
    throw new ServiceUnavailableError(
      "SUPABASE_UNAVAILABLE",
      `Database unavailable during ${operation} on ${table}.`,
    );
  }
  throw new AppError(
    500,
    "ADMIN_DB_ERROR",
    `Admin ${operation} on ${table} failed${error.code ? ` (${error.code})` : ""}`,
  );
}

export class SupabaseAdminRepository implements AdminRepository {
  constructor(
    private readonly cfg: NodeApiConfig,
    private readonly storageService: StorageService,
  ) {}

  private async recordAudit(
    accessToken: string,
    adminId: string,
    action: string,
    targetType: string,
    targetId: string | null,
    metadata: Record<string, unknown>,
  ): Promise<AuditLogItemResult> {
    const sb = createUserSupabaseClient(this.cfg, accessToken);
    const { data, error } = await sb
      .from("admin_audit_log")
      .insert({
        id: crypto.randomUUID(),
        admin_id: adminId,
        action,
        target_type: targetType,
        target_id: targetId,
        metadata,
      })
      .select("id, admin_id, action, target_type, target_id, metadata, created_at")
      .single();
    if (error) throwAdminDbError("admin_audit_log", "insert", error);
    return data as AuditLogItemResult;
  }

  async getOverview(accessToken: string): Promise<AdminOverviewResult> {
    const sb = createUserSupabaseClient(this.cfg, accessToken);
    const [
      farmersRes,
      farmsRes,
      plotsRes,
      cropsRes,
      scansRes,
      pendingRes,
      diseasesRes,
      advisoriesRes,
    ] = await Promise.all([
      sb.from("profiles").select("id", { count: "exact", head: true }).eq("role", "farmer"),
      sb.from("farms").select("id", { count: "exact", head: true }).is("deleted_at", null),
      sb.from("plots").select("id", { count: "exact", head: true }).is("deleted_at", null),
      sb.from("crops").select("id", { count: "exact", head: true }).is("deleted_at", null),
      sb.from("scan_reports").select("id", { count: "exact", head: true }).is("deleted_at", null),
      sb
        .from("scan_reports")
        .select("id", { count: "exact", head: true })
        .is("deleted_at", null)
        .eq("review_status", "pending_review"),
      sb.from("disease_knowledge").select("id", { count: "exact", head: true }).eq("is_published", true),
      sb
        .from("advisory_content")
        .select("id", { count: "exact", head: true })
        .eq("review_status", "approved"),
    ]);

    for (const r of [
      farmersRes,
      farmsRes,
      plotsRes,
      cropsRes,
      scansRes,
      pendingRes,
      diseasesRes,
      advisoriesRes,
    ]) {
      if (r.error) throw new Error(r.error.message);
    }

    const aiReady = Boolean(this.cfg.geminiApiKey);
    return {
      total_farmers: farmersRes.count ?? 0,
      total_farms: farmsRes.count ?? 0,
      total_plots: plotsRes.count ?? 0,
      total_crops: cropsRes.count ?? 0,
      total_scans: scansRes.count ?? 0,
      pending_scan_reviews: pendingRes.count ?? 0,
      published_diseases: diseasesRes.count ?? 0,
      approved_advisories: advisoriesRes.count ?? 0,
      ai_model_ready: aiReady,
      model_version: aiReady ? `gemini:${this.cfg.geminiModel}` : null,
    };
  }

  async listAuditLogs(
    accessToken: string,
    limit: number,
    filters?: { action?: string; target_type?: string },
  ): Promise<AuditLogItemResult[]> {
    const sb = createUserSupabaseClient(this.cfg, accessToken);
    let query = sb
      .from("admin_audit_log")
      .select("id, admin_id, action, target_type, target_id, metadata, created_at")
      .order("created_at", { ascending: false })
      .limit(limit);
    if (filters?.action) query = query.eq("action", filters.action);
    if (filters?.target_type) query = query.eq("target_type", filters.target_type);
    const { data, error } = await query;
    if (error) throw new Error(error.message);
    return ((data ?? []) as AuditLogItemResult[]).map((r) => ({
      ...r,
      metadata: r.metadata ?? {},
    }));
  }

  async listFarmers(
    accessToken: string,
    filters: { q?: string; is_active?: boolean; limit: number; offset: number },
  ) {
    const sb = createUserSupabaseClient(this.cfg, accessToken);
    let q = sb
      .from("profiles")
      .select("id, full_name, phone, preferred_language, district, state, is_active, created_at", {
        count: "exact",
      })
      .eq("role", "farmer");
    if (filters.is_active !== undefined) q = q.eq("is_active", filters.is_active);
    if (filters.q?.trim()) {
      const term = `%${filters.q.trim()}%`;
      q = q.or(
        `full_name.ilike.${term},phone.ilike.${term},district.ilike.${term},state.ilike.${term}`,
      );
    }
    const { data, count, error } = await q
      .order("created_at", { ascending: false })
      .range(filters.offset, filters.offset + filters.limit - 1);
    if (error) throwAdminDbError("farms", "select", error);

    const rows = (data ?? []) as Array<{
      id: string;
      full_name: string;
      phone: string | null;
      preferred_language: string;
      district: string | null;
      state: string | null;
      is_active: boolean;
      created_at: string;
    }>;

    const items = await Promise.all(
      rows.map(async (p) => {
        const [farmRes, scanRes] = await Promise.all([
          sb
            .from("farms")
            .select("id", { count: "exact", head: true })
            .eq("owner_id", p.id)
            .is("deleted_at", null),
          sb
            .from("scan_reports")
            .select("id", { count: "exact", head: true })
            .eq("owner_id", p.id)
            .is("deleted_at", null),
        ]);
        return {
          ...p,
          farm_count: farmRes.count ?? 0,
          scan_count: scanRes.count ?? 0,
        };
      }),
    );

    return { total: count ?? 0, limit: filters.limit, offset: filters.offset, items };
  }

  async getFarmerDetail(accessToken: string, farmerId: string) {
    const sb = createUserSupabaseClient(this.cfg, accessToken);
    const { data: profile, error } = await sb
      .from("profiles")
      .select("id, full_name, phone, preferred_language, district, state, is_active, created_at")
      .eq("id", farmerId)
      .eq("role", "farmer")
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!profile) return null;

    const [farmsRes, scanRes] = await Promise.all([
      sb
        .from("farms")
        .select(
          "id, owner_id, name, village, district, state, approximate_location, area, area_unit, created_at",
        )
        .eq("owner_id", farmerId)
        .is("deleted_at", null)
        .order("created_at", { ascending: false }),
      sb
        .from("scan_reports")
        .select("id", { count: "exact", head: true })
        .eq("owner_id", farmerId)
        .is("deleted_at", null),
    ]);
    if (farmsRes.error) throw new Error(farmsRes.error.message);

    const farms = (farmsRes.data ?? []) as Array<Record<string, unknown> & { id: string }>;
    const farmSummaries = await Promise.all(
      farms.map(async (f) => {
        const { data: plots } = await sb
          .from("plots")
          .select("id")
          .eq("farm_id", f.id)
          .is("deleted_at", null);
        const plotIds = ((plots ?? []) as Array<{ id: string }>).map((pl) => pl.id);
        let cropCount = 0;
        if (plotIds.length > 0) {
          const { count } = await sb
            .from("crops")
            .select("id", { count: "exact", head: true })
            .in("plot_id", plotIds)
            .is("deleted_at", null);
          cropCount = count ?? 0;
        }
        return {
          ...f,
          owner_name: (profile as { full_name: string }).full_name,
          plot_count: plotIds.length,
          crop_count: cropCount,
        };
      }),
    );

    return {
      ...profile,
      scan_count: scanRes.count ?? 0,
      farms: farmSummaries,
    };
  }

  async listFarms(
    accessToken: string,
    filters: { q?: string; limit: number; offset: number },
  ) {
    const sb = createUserSupabaseClient(this.cfg, accessToken);
    let q = sb
      .from("farms")
      .select(
        "id, owner_id, name, village, district, state, approximate_location, area, area_unit, created_at",
        { count: "exact" },
      )
      .is("deleted_at", null);
    if (filters.q?.trim()) {
      const term = `%${filters.q.trim()}%`;
      q = q.or(`name.ilike.${term},village.ilike.${term},district.ilike.${term},state.ilike.${term}`);
    }
    const { data, count, error } = await q
      .order("created_at", { ascending: false })
      .range(filters.offset, filters.offset + filters.limit - 1);
    if (error) throwAdminDbError("farms", "select", error);

    const rows = (data ?? []) as Array<Record<string, unknown> & { id: string; owner_id: string }>;
    const items = await Promise.all(
      rows.map(async (f) => {
        const [{ data: owner }, { data: plots }] = await Promise.all([
          sb.from("profiles").select("full_name").eq("id", f.owner_id).maybeSingle(),
          sb.from("plots").select("id").eq("farm_id", f.id).is("deleted_at", null),
        ]);
        const plotIds = ((plots ?? []) as Array<{ id: string }>).map((pl) => pl.id);
        let cropCount = 0;
        if (plotIds.length > 0) {
          const { count: cCount } = await sb
            .from("crops")
            .select("id", { count: "exact", head: true })
            .in("plot_id", plotIds)
            .is("deleted_at", null);
          cropCount = cCount ?? 0;
        }
        return {
          ...f,
          owner_name: (owner as { full_name: string } | null)?.full_name ?? null,
          plot_count: plotIds.length,
          crop_count: cropCount,
        };
      }),
    );

    return { total: count ?? 0, limit: filters.limit, offset: filters.offset, items };
  }

  async getFarmDetail(accessToken: string, farmId: string) {
    const sb = createUserSupabaseClient(this.cfg, accessToken);
    const { data: farm, error } = await sb
      .from("farms")
      .select(
        "id, owner_id, name, village, district, state, approximate_location, area, area_unit, created_at",
      )
      .eq("id", farmId)
      .is("deleted_at", null)
      .maybeSingle();
    if (error) throwAdminDbError("farms", "select", error);
    if (!farm) return null;

    const [{ data: owner }, { data: plots }] = await Promise.all([
      sb
        .from("profiles")
        .select("full_name")
        .eq("id", (farm as { owner_id: string }).owner_id)
        .maybeSingle(),
      sb
        .from("plots")
        .select("id, farm_id, name, area, area_unit, soil_type, irrigation_type")
        .eq("farm_id", farmId)
        .is("deleted_at", null)
        .order("created_at", { ascending: false }),
    ]);

    const plotRows = (plots ?? []) as Array<Record<string, unknown> & { id: string }>;
    const plotSummaries = await Promise.all(
      plotRows.map(async (pl) => {
        const { data: crops } = await sb
          .from("crops")
          .select("id, plot_id, crop_name, variety, sowing_date, current_stage, status")
          .eq("plot_id", pl.id)
          .is("deleted_at", null)
          .order("created_at", { ascending: false });
        return { ...pl, crops: crops ?? [] };
      }),
    );

    return {
      ...farm,
      owner_name: (owner as { full_name: string } | null)?.full_name ?? null,
      plots: plotSummaries,
    };
  }

  async listScans(
    accessToken: string,
    filters: {
      review_status?: string;
      crop_name?: string;
      predicted_issue?: string;
      q?: string;
      date_from?: string;
      date_to?: string;
      limit: number;
      offset: number;
    },
  ) {
    const sb = createUserSupabaseClient(this.cfg, accessToken);
    let matchingCropIds: string[] | null = null;
    if (filters.crop_name?.trim()) {
      const { data: cropsData } = await sb
        .from("crops")
        .select("id")
        .ilike("crop_name", `%${filters.crop_name.trim()}%`);
      matchingCropIds = ((cropsData ?? []) as Array<{ id: string }>).map((c) => c.id);
      if (matchingCropIds.length === 0) {
        return { total: 0, limit: filters.limit, offset: filters.offset, items: [] };
      }
    }

    let q = sb
      .from("scan_reports")
      .select(
        "id, owner_id, farm_id, crop_id, predicted_issue, confidence, model_version, is_low_confidence, review_status, created_at",
        { count: "exact" },
      )
      .is("deleted_at", null);
    if (filters.review_status?.trim()) q = q.eq("review_status", filters.review_status.trim());
    if (filters.predicted_issue?.trim()) {
      q = q.ilike("predicted_issue", `%${filters.predicted_issue.trim()}%`);
    }
    if (filters.q?.trim()) {
      const term = `%${filters.q.trim()}%`;
      q = q.or(`predicted_issue.ilike.${term},model_version.ilike.${term}`);
    }
    if (filters.date_from) q = q.gte("created_at", `${filters.date_from}T00:00:00.000Z`);
    if (filters.date_to) q = q.lte("created_at", `${filters.date_to}T23:59:59.999Z`);
    if (matchingCropIds) q = q.in("crop_id", matchingCropIds);

    const { data, count, error } = await q
      .order("created_at", { ascending: false })
      .range(filters.offset, filters.offset + filters.limit - 1);
    if (error) throwAdminDbError("farms", "select", error);

    const rows = (data ?? []) as Array<
      Record<string, unknown> & { owner_id: string; farm_id: string; crop_id: string | null }
    >;
    const items = await Promise.all(
      rows.map(async (s) => {
        const [{ data: owner }, { data: farm }, cropRes] = await Promise.all([
          sb.from("profiles").select("full_name").eq("id", s.owner_id).maybeSingle(),
          sb.from("farms").select("name").eq("id", s.farm_id).maybeSingle(),
          s.crop_id
            ? sb.from("crops").select("crop_name").eq("id", s.crop_id).maybeSingle()
            : Promise.resolve({ data: null }),
        ]);
        return {
          ...s,
          owner_name: (owner as { full_name: string } | null)?.full_name ?? null,
          farm_name: (farm as { name: string } | null)?.name ?? null,
          crop_name: (cropRes.data as { crop_name: string } | null)?.crop_name ?? null,
        };
      }),
    );

    return { total: count ?? 0, limit: filters.limit, offset: filters.offset, items };
  }

  async getScanDetail(accessToken: string, scanId: string) {
    const sb = createUserSupabaseClient(this.cfg, accessToken);
    const { data: scan, error } = await sb
      .from("scan_reports")
      .select(
        "id, owner_id, farm_id, crop_id, image_path, predicted_issue, confidence, model_version, is_low_confidence, review_status, farmer_notes, admin_notes, inference_meta, created_at, updated_at",
      )
      .eq("id", scanId)
      .is("deleted_at", null)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!scan) return null;

    const s = scan as Record<string, unknown> & {
      id: string;
      owner_id: string;
      farm_id: string;
      crop_id: string | null;
      image_path: string;
      inference_meta: Record<string, unknown> | null;
    };

    const [{ data: owner }, { data: farm }, cropRes, fbRes, auditRes, signedUrl] =
      await Promise.all([
        sb.from("profiles").select("full_name").eq("id", s.owner_id).maybeSingle(),
        sb.from("farms").select("name").eq("id", s.farm_id).maybeSingle(),
        s.crop_id
          ? sb.from("crops").select("crop_name").eq("id", s.crop_id).maybeSingle()
          : Promise.resolve({ data: null }),
        sb
          .from("scan_feedback")
          .select("id, user_id, feedback_type, comment, created_at")
          .eq("scan_id", s.id)
          .order("created_at", { ascending: false }),
        sb
          .from("admin_audit_log")
          .select("id, admin_id, action, metadata, created_at")
          .eq("target_type", "scan_report")
          .eq("target_id", s.id)
          .order("created_at", { ascending: false }),
        this.storageService.createSignedUrl(s.image_path, SIGNED_URL_EXPIRY_SECONDS),
      ]);

    const auditRows = (auditRes.data ?? []) as Array<{
      id: string;
      admin_id: string | null;
      action: string;
      metadata: Record<string, unknown> | null;
      created_at: string;
    }>;

    return {
      id: s.id,
      owner_id: s.owner_id,
      owner_name: (owner as { full_name: string } | null)?.full_name ?? null,
      farm_id: s.farm_id,
      farm_name: (farm as { name: string } | null)?.name ?? null,
      crop_id: s.crop_id,
      crop_name: (cropRes.data as { crop_name: string } | null)?.crop_name ?? null,
      image_signed_url: signedUrl,
      image_url_expires_in_seconds: SIGNED_URL_EXPIRY_SECONDS,
      predicted_issue: s.predicted_issue,
      confidence: s.confidence,
      model_version: s.model_version,
      is_low_confidence: s.is_low_confidence,
      review_status: s.review_status,
      farmer_notes: s.farmer_notes,
      admin_notes: s.admin_notes,
      inference_meta: s.inference_meta ?? {},
      feedback: fbRes.data ?? [],
      review_history: auditRows.map((a) => ({
        id: a.id,
        admin_id: a.admin_id,
        action: a.action,
        review_action: (a.metadata?.review_action as string | undefined) ?? null,
        original_predicted_issue:
          (a.metadata?.original_predicted_issue as string | undefined) ?? null,
        reviewed_classification: (a.metadata?.reviewed_classification as string | undefined) ?? null,
        previous_review_status: (a.metadata?.previous_review_status as string | undefined) ?? null,
        new_review_status: (a.metadata?.new_review_status as string | undefined) ?? null,
        reviewer_notes: (a.metadata?.reviewer_notes as string | undefined) ?? null,
        created_at: a.created_at,
      })),
      created_at: s.created_at,
      updated_at: s.updated_at,
    };
  }

  async reviewScan(
    accessToken: string,
    scanId: string,
    adminId: string,
    payload: ScanReviewInput,
  ) {
    const sb = createUserSupabaseClient(this.cfg, accessToken);
    const { data: scan, error } = await sb
      .from("scan_reports")
      .select("id, predicted_issue, model_version, review_status, admin_notes")
      .eq("id", scanId)
      .is("deleted_at", null)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!scan) throw new NotFoundError("Scan report");

    const s = scan as {
      id: string;
      predicted_issue: string;
      model_version: string;
      review_status: string;
      admin_notes: string | null;
    };

    if (
      payload.expected_review_status !== undefined &&
      payload.expected_review_status !== null &&
      s.review_status !== payload.expected_review_status
    ) {
      throw new ConflictError(
        "Scan review status has changed since you loaded this record; refresh and retry.",
      );
    }

    let classification = normalizeNullableText(payload.reviewed_classification);
    if (payload.action === "correct_classification" && !classification) {
      throw new ValidationError(
        "reviewed_classification is required when correcting a classification",
      );
    }
    if (payload.action === "confirm_prediction" && !classification) {
      classification = s.predicted_issue;
    }

    const notes = normalizeNullableText(payload.reviewer_notes);
    const previousStatus = s.review_status;
    const newStatus = ACTION_TO_REVIEW_STATUS[payload.action];

    const updates: Record<string, unknown> = { review_status: newStatus };
    if (notes) updates.admin_notes = notes;

    const { error: updErr } = await sb.from("scan_reports").update(updates).eq("id", scanId);
    if (updErr) throw new Error(updErr.message);

    const audit = await this.recordAudit(
      accessToken,
      adminId,
      `scan_review:${payload.action}`,
      "scan_report",
      scanId,
      {
        review_action: payload.action,
        original_predicted_issue: s.predicted_issue,
        reviewed_classification: classification,
        previous_review_status: previousStatus,
        new_review_status: newStatus,
        reviewer_notes: notes,
        model_version: s.model_version,
      },
    );

    return {
      scan_id: s.id,
      original_predicted_issue: s.predicted_issue,
      reviewed_classification: classification,
      review_action: payload.action,
      review_status: newStatus,
      reviewer_id: adminId,
      audit_log_id: audit.id,
      reviewed_at: audit.created_at,
    };
  }

  async listDiseases(
    accessToken: string,
    filters: {
      language?: string;
      is_published?: boolean;
      crop_name?: string;
      q?: string;
      limit: number;
      offset: number;
    },
  ) {
    const sb = createUserSupabaseClient(this.cfg, accessToken);
    let q = sb
      .from("disease_knowledge")
      .select(
        "id, crop_name, disease_name, symptoms, prevention, advisory, source_url, reviewed_by, reviewed_at, language, is_published, created_at, updated_at",
        { count: "exact" },
      );
    if (filters.language) q = q.eq("language", filters.language);
    if (filters.is_published !== undefined) q = q.eq("is_published", filters.is_published);
    if (filters.crop_name?.trim()) q = q.ilike("crop_name", `%${filters.crop_name.trim()}%`);
    if (filters.q?.trim()) {
      const term = `%${filters.q.trim()}%`;
      q = q.or(`crop_name.ilike.${term},disease_name.ilike.${term},symptoms.ilike.${term}`);
    }
    const { data, count, error } = await q
      .order("updated_at", { ascending: false })
      .range(filters.offset, filters.offset + filters.limit - 1);
    if (error) throw new Error(error.message);
    return { total: count ?? 0, limit: filters.limit, offset: filters.offset, items: data ?? [] };
  }

  async createDisease(accessToken: string, adminId: string, payload: DiseaseCreateInput) {
    const reviewer = normalizeNullableText(payload.reviewed_by);
    if (payload.is_published && !reviewer) {
      throw new ValidationError(
        "Unreviewed disease knowledge cannot be published. Provide reviewed_by first.",
      );
    }
    const now = new Date().toISOString();
    const sb = createUserSupabaseClient(this.cfg, accessToken);
    const { data, error } = await sb
      .from("disease_knowledge")
      .insert({
        id: crypto.randomUUID(),
        crop_name: payload.crop_name.trim(),
        disease_name: payload.disease_name.trim(),
        symptoms: payload.symptoms.trim(),
        prevention: normalizeNullableText(payload.prevention),
        advisory: normalizeNullableText(payload.advisory),
        source_url: normalizeNullableText(payload.source_url),
        reviewed_by: reviewer,
        reviewed_at: reviewer ? now : null,
        language: payload.language,
        is_published: payload.is_published,
      })
      .select(
        "id, crop_name, disease_name, symptoms, prevention, advisory, source_url, reviewed_by, reviewed_at, language, is_published, created_at, updated_at",
      )
      .single();
    if (error) {
      if (error.code === "23505") {
        throw new ConflictError(
          "A disease entry with the same crop, disease name, and language already exists.",
        );
      }
      throw new Error(error.message);
    }
    const row = data as {
      id: string;
      crop_name: string;
      disease_name: string;
      language: string;
      is_published: boolean;
      reviewed_by: string | null;
    };
    await this.recordAudit(accessToken, adminId, "disease_knowledge:create", "disease_knowledge", row.id, {
      crop_name: row.crop_name,
      disease_name: row.disease_name,
      language: row.language,
      is_published: row.is_published,
      reviewed_by: row.reviewed_by,
    });
    return data;
  }

  async getDiseaseDetail(accessToken: string, diseaseId: string) {
    const sb = createUserSupabaseClient(this.cfg, accessToken);
    const { data, error } = await sb
      .from("disease_knowledge")
      .select(
        "id, crop_name, disease_name, symptoms, prevention, advisory, source_url, reviewed_by, reviewed_at, language, is_published, created_at, updated_at",
      )
      .eq("id", diseaseId)
      .maybeSingle();
    if (error) throw new Error(error.message);
    return data ?? null;
  }

  async updateDisease(
    accessToken: string,
    diseaseId: string,
    adminId: string,
    payload: DiseaseUpdateInput,
  ) {
    const sb = createUserSupabaseClient(this.cfg, accessToken);
    const existing = (await this.getDiseaseDetail(accessToken, diseaseId)) as {
      id: string;
      is_published: boolean;
      reviewed_by: string | null;
    } | null;
    if (!existing) throw new NotFoundError("Disease knowledge entry");

    const updates: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(payload)) {
      if (v === undefined) continue;
      updates[k] = typeof v === "string" ? normalizeNullableText(v) : v;
    }
    if (Object.keys(updates).length === 0) {
      return existing;
    }
    const nextPublished =
      updates.is_published !== undefined ? Boolean(updates.is_published) : existing.is_published;
    const nextReviewer =
      updates.reviewed_by !== undefined
        ? (updates.reviewed_by as string | null)
        : existing.reviewed_by;
    if (nextPublished && !nextReviewer) {
      throw new ValidationError(
        "Unreviewed disease knowledge cannot be published. Provide reviewed_by first.",
      );
    }
    if (updates.reviewed_by !== undefined && nextReviewer) {
      updates.reviewed_at = new Date().toISOString();
    }

    const { data, error } = await sb
      .from("disease_knowledge")
      .update(updates)
      .eq("id", diseaseId)
      .select(
        "id, crop_name, disease_name, symptoms, prevention, advisory, source_url, reviewed_by, reviewed_at, language, is_published, created_at, updated_at",
      )
      .single();
    if (error) {
      if (error.code === "23505") {
        throw new ConflictError(
          "A disease entry with the same crop, disease name, and language already exists.",
        );
      }
      throw new Error(error.message);
    }
    const row = data as { id: string; is_published: boolean; reviewed_by: string | null; language: string };
    await this.recordAudit(accessToken, adminId, "disease_knowledge:update", "disease_knowledge", row.id, {
      updated_fields: Object.keys(updates).sort(),
      is_published: row.is_published,
      reviewed_by: row.reviewed_by,
      language: row.language,
    });
    return data;
  }

  async listAdvisories(
    accessToken: string,
    filters: {
      language?: string;
      review_status?: string;
      disease_id?: string;
      crop_name?: string;
      q?: string;
      limit: number;
      offset: number;
    },
  ) {
    const sb = createUserSupabaseClient(this.cfg, accessToken);
    let matchingDiseaseIds: string[] | null = null;
    if (filters.crop_name?.trim()) {
      const { data: dis } = await sb
        .from("disease_knowledge")
        .select("id")
        .ilike("crop_name", `%${filters.crop_name.trim()}%`);
      matchingDiseaseIds = ((dis ?? []) as Array<{ id: string }>).map((d) => d.id);
      if (matchingDiseaseIds.length === 0) {
        return { total: 0, limit: filters.limit, offset: filters.offset, items: [] };
      }
    }

    let q = sb
      .from("advisory_content")
      .select(
        "id, disease_id, language, title, content, safety_note, region, review_status, created_at, updated_at",
        { count: "exact" },
      );
    if (filters.language) q = q.eq("language", filters.language);
    if (filters.review_status) q = q.eq("review_status", filters.review_status);
    if (filters.disease_id) q = q.eq("disease_id", filters.disease_id);
    if (matchingDiseaseIds) q = q.in("disease_id", matchingDiseaseIds);
    if (filters.q?.trim()) {
      const term = `%${filters.q.trim()}%`;
      q = q.or(`title.ilike.${term},content.ilike.${term},region.ilike.${term}`);
    }

    const { data, count, error } = await q
      .order("updated_at", { ascending: false })
      .range(filters.offset, filters.offset + filters.limit - 1);
    if (error) throw new Error(error.message);

    const rows = (data ?? []) as Array<
      Record<string, unknown> & { disease_id: string; review_status: string }
    >;
    const items = await Promise.all(
      rows.map(async (row) => {
        const { data: dis } = await sb
          .from("disease_knowledge")
          .select("crop_name, disease_name, is_published")
          .eq("id", row.disease_id)
          .maybeSingle();
        const d = dis as { crop_name: string; disease_name: string; is_published: boolean } | null;
        const diseasePub = Boolean(d?.is_published);
        return {
          ...row,
          crop_name: d?.crop_name ?? null,
          disease_name: d?.disease_name ?? null,
          disease_is_published: diseasePub,
          is_visible_to_farmers: row.review_status === "approved" && diseasePub,
        };
      }),
    );

    return { total: count ?? 0, limit: filters.limit, offset: filters.offset, items };
  }

  async createAdvisory(accessToken: string, adminId: string, payload: AdvisoryCreateInput) {
    if (payload.review_status === "approved") {
      throw new ValidationError(
        "New advisories cannot be created directly as approved. Save as draft or under_review first.",
      );
    }
    const sb = createUserSupabaseClient(this.cfg, accessToken);
    const { data: dis } = await sb
      .from("disease_knowledge")
      .select("id, crop_name, disease_name, is_published")
      .eq("id", payload.disease_id)
      .maybeSingle();
    if (!dis) throw new NotFoundError("Disease knowledge entry");

    const { data, error } = await sb
      .from("advisory_content")
      .insert({
        id: crypto.randomUUID(),
        disease_id: payload.disease_id,
        language: payload.language,
        title: payload.title.trim(),
        content: payload.content.trim(),
        safety_note: normalizeNullableText(payload.safety_note),
        region: normalizeNullableText(payload.region),
        review_status: payload.review_status,
      })
      .select(
        "id, disease_id, language, title, content, safety_note, region, review_status, created_at, updated_at",
      )
      .single();
    if (error) throw new Error(error.message);

    const row = data as Record<string, unknown> & { id: string; disease_id: string; language: string; review_status: string };
    await this.recordAudit(accessToken, adminId, "advisory_content:create", "advisory_content", row.id, {
      disease_id: row.disease_id,
      language: row.language,
      previous_review_status: null,
      new_review_status: row.review_status,
      updated_fields: ["disease_id", "language", "title", "content", "review_status"],
    });
    const d = dis as { crop_name: string; disease_name: string; is_published: boolean };
    return {
      ...row,
      crop_name: d.crop_name,
      disease_name: d.disease_name,
      disease_is_published: Boolean(d.is_published),
      is_visible_to_farmers: false,
    };
  }

  async getAdvisoryDetail(accessToken: string, advisoryId: string) {
    const sb = createUserSupabaseClient(this.cfg, accessToken);
    const { data: row, error } = await sb
      .from("advisory_content")
      .select(
        "id, disease_id, language, title, content, safety_note, region, review_status, created_at, updated_at",
      )
      .eq("id", advisoryId)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!row) return null;

    const r = row as Record<string, unknown> & { id: string; disease_id: string; review_status: string };
    const [{ data: dis }, { data: audits }] = await Promise.all([
      sb
        .from("disease_knowledge")
        .select("crop_name, disease_name, is_published")
        .eq("id", r.disease_id)
        .maybeSingle(),
      sb
        .from("admin_audit_log")
        .select("id, admin_id, action, metadata, created_at")
        .eq("target_type", "advisory_content")
        .eq("target_id", r.id)
        .order("created_at", { ascending: false }),
    ]);

    const d = dis as { crop_name: string; disease_name: string; is_published: boolean } | null;
    const diseasePub = Boolean(d?.is_published);
    return {
      ...r,
      crop_name: d?.crop_name ?? null,
      disease_name: d?.disease_name ?? null,
      disease_is_published: diseasePub,
      is_visible_to_farmers: r.review_status === "approved" && diseasePub,
      audit_history: ((audits ?? []) as AuditLogItemResult[]).map((a) => ({
        id: a.id,
        admin_id: a.admin_id,
        action: a.action,
        previous_review_status: (a.metadata?.previous_review_status as string | undefined) ?? null,
        new_review_status: (a.metadata?.new_review_status as string | undefined) ?? null,
        updated_fields: (a.metadata?.updated_fields as string[] | undefined) ?? [],
        created_at: a.created_at,
      })),
    };
  }

  async updateAdvisory(
    accessToken: string,
    advisoryId: string,
    adminId: string,
    payload: AdvisoryUpdateInput,
  ) {
    const sb = createUserSupabaseClient(this.cfg, accessToken);
    const { data: existing, error: getErr } = await sb
      .from("advisory_content")
      .select("id, disease_id, review_status")
      .eq("id", advisoryId)
      .maybeSingle();
    if (getErr) throw new Error(getErr.message);
    if (!existing) throw new NotFoundError("Advisory");

    const prevStatus = (existing as { review_status: string }).review_status;
    const nextStatus = payload.review_status ?? prevStatus;
    if (!ADVISORY_TRANSITIONS[prevStatus]?.has(nextStatus)) {
      throw new ValidationError(
        `Cannot transition advisory directly from '${prevStatus}' to '${nextStatus}'. Move it to 'under_review' before approving.`,
      );
    }

    const diseaseId = payload.disease_id ?? (existing as { disease_id: string }).disease_id;
    const { data: dis } = await sb
      .from("disease_knowledge")
      .select("id, crop_name, disease_name, is_published")
      .eq("id", diseaseId)
      .maybeSingle();
    if (!dis) throw new NotFoundError("Disease knowledge entry");

    const updates: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(payload)) {
      if (v === undefined) continue;
      updates[k] = typeof v === "string" ? normalizeNullableText(v) : v;
    }
    if (Object.keys(updates).length === 0) {
      const { data: unchanged } = await sb
        .from("advisory_content")
        .select(
          "id, disease_id, language, title, content, safety_note, region, review_status, created_at, updated_at",
        )
        .eq("id", advisoryId)
        .single();
      const d = dis as { crop_name: string; disease_name: string; is_published: boolean };
      const diseasePub = Boolean(d.is_published);
      return {
        ...(unchanged as Record<string, unknown>),
        crop_name: d.crop_name,
        disease_name: d.disease_name,
        disease_is_published: diseasePub,
        is_visible_to_farmers: prevStatus === "approved" && diseasePub,
      };
    }

    const { data: updated, error: updErr } = await sb
      .from("advisory_content")
      .update(updates)
      .eq("id", advisoryId)
      .select(
        "id, disease_id, language, title, content, safety_note, region, review_status, created_at, updated_at",
      )
      .single();
    if (updErr) throw new Error(updErr.message);

    const row = updated as Record<string, unknown> & {
      id: string;
      disease_id: string;
      language: string;
      review_status: string;
    };
    const actionName =
      row.review_status !== prevStatus
        ? `advisory_content:status_${row.review_status}`
        : "advisory_content:update";
    await this.recordAudit(accessToken, adminId, actionName, "advisory_content", row.id, {
      disease_id: row.disease_id,
      language: row.language,
      previous_review_status: prevStatus,
      new_review_status: row.review_status,
      updated_fields: Object.keys(updates).sort(),
    });

    const d = dis as { crop_name: string; disease_name: string; is_published: boolean };
    const diseasePub = Boolean(d.is_published);
    return {
      ...row,
      crop_name: d.crop_name,
      disease_name: d.disease_name,
      disease_is_published: diseasePub,
      is_visible_to_farmers: row.review_status === "approved" && diseasePub,
    };
  }

  async listBlogs(
    accessToken: string,
    filters: { language?: string; status?: string; q?: string; limit: number; offset: number },
  ) {
    const sb = createUserSupabaseClient(this.cfg, accessToken);
    let q = sb
      .from("blog_posts")
      .select(
        "id, slug, language, title, summary, body, cover_image, status, published_at, seo_title, meta_description, created_at, updated_at",
        { count: "exact" },
      );
    if (filters.language) q = q.eq("language", filters.language);
    if (filters.status) q = q.eq("status", filters.status);
    if (filters.q?.trim()) {
      const term = `%${filters.q.trim()}%`;
      q = q.or(`title.ilike.${term},slug.ilike.${term},summary.ilike.${term}`);
    }
    const { data, count, error } = await q
      .order("updated_at", { ascending: false })
      .range(filters.offset, filters.offset + filters.limit - 1);
    if (error) throw new Error(error.message);
    return { total: count ?? 0, limit: filters.limit, offset: filters.offset, items: data ?? [] };
  }

  async createBlog(accessToken: string, adminId: string, payload: BlogCreateInput) {
    const slug = normalizeSlug(payload.slug);
    const now = new Date().toISOString();
    const sb = createUserSupabaseClient(this.cfg, accessToken);
    const { data, error } = await sb
      .from("blog_posts")
      .insert({
        id: crypto.randomUUID(),
        slug,
        language: payload.language,
        title: payload.title.trim(),
        summary: normalizeNullableText(payload.summary),
        body: payload.body.trim(),
        cover_image: normalizeNullableText(payload.cover_image),
        status: payload.status,
        published_at: payload.status === "published" ? now : null,
        seo_title: normalizeNullableText(payload.seo_title),
        meta_description: normalizeNullableText(payload.meta_description),
      })
      .select(
        "id, slug, language, title, summary, body, cover_image, status, published_at, seo_title, meta_description, created_at, updated_at",
      )
      .single();
    if (error) {
      if (error.code === "23505") {
        throw new ConflictError("A blog post with the same slug and language already exists.");
      }
      throw new Error(error.message);
    }
    const row = data as { id: string; slug: string; language: string; status: string };
    await this.recordAudit(accessToken, adminId, "blog_post:create", "blog_post", row.id, {
      slug: row.slug,
      language: row.language,
      previous_status: null,
      new_status: row.status,
      updated_fields: ["slug", "language", "title", "body", "status"],
    });
    return data;
  }

  async getBlogDetail(accessToken: string, blogId: string) {
    const sb = createUserSupabaseClient(this.cfg, accessToken);
    const { data: row, error } = await sb
      .from("blog_posts")
      .select(
        "id, slug, language, title, summary, body, cover_image, status, published_at, seo_title, meta_description, created_at, updated_at",
      )
      .eq("id", blogId)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!row) return null;

    const { data: audits } = await sb
      .from("admin_audit_log")
      .select("id, admin_id, action, metadata, created_at")
      .eq("target_type", "blog_post")
      .eq("target_id", blogId)
      .order("created_at", { ascending: false });

    return {
      ...row,
      audit_history: ((audits ?? []) as AuditLogItemResult[]).map((a) => ({
        id: a.id,
        admin_id: a.admin_id,
        action: a.action,
        previous_status: (a.metadata?.previous_status as string | undefined) ?? null,
        new_status: (a.metadata?.new_status as string | undefined) ?? null,
        updated_fields: (a.metadata?.updated_fields as string[] | undefined) ?? [],
        created_at: a.created_at,
      })),
    };
  }

  async updateBlog(
    accessToken: string,
    blogId: string,
    adminId: string,
    payload: BlogUpdateInput,
  ) {
    const sb = createUserSupabaseClient(this.cfg, accessToken);
    const { data: existing, error: getErr } = await sb
      .from("blog_posts")
      .select("id, status, published_at")
      .eq("id", blogId)
      .maybeSingle();
    if (getErr) throw new Error(getErr.message);
    if (!existing) throw new NotFoundError("Blog post");

    const prevStatus = (existing as { status: string }).status;
    const prevPublishedAt = (existing as { published_at: string | null }).published_at;
    const updates: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(payload)) {
      if (v === undefined) continue;
      if (k === "slug" && typeof v === "string") {
        updates.slug = normalizeSlug(v);
      } else {
        updates[k] = typeof v === "string" ? normalizeNullableText(v) : v;
      }
    }
    const nextStatus = (updates.status as string | undefined) ?? prevStatus;
    if (Object.keys(updates).length === 0) {
      const { data: unchanged } = await sb
        .from("blog_posts")
        .select(
          "id, slug, language, title, summary, body, cover_image, status, published_at, seo_title, meta_description, created_at, updated_at",
        )
        .eq("id", blogId)
        .single();
      return unchanged;
    }
    if (nextStatus === "published" && !prevPublishedAt) {
      updates.published_at = new Date().toISOString();
    }

    const { data: updated, error: updErr } = await sb
      .from("blog_posts")
      .update(updates)
      .eq("id", blogId)
      .select(
        "id, slug, language, title, summary, body, cover_image, status, published_at, seo_title, meta_description, created_at, updated_at",
      )
      .single();
    if (updErr) {
      if (updErr.code === "23505") {
        throw new ConflictError("A blog post with the same slug and language already exists.");
      }
      throw new Error(updErr.message);
    }
    const row = updated as { id: string; slug: string; language: string; status: string };
    const actionName =
      row.status !== prevStatus ? `blog_post:status_${row.status}` : "blog_post:update";
    await this.recordAudit(accessToken, adminId, actionName, "blog_post", row.id, {
      slug: row.slug,
      language: row.language,
      previous_status: prevStatus,
      new_status: row.status,
      updated_fields: Object.keys(updates).sort(),
    });
    return updated;
  }

  async updateAdminSelf(accessToken: string, adminId: string, payload: AdminSelfUpdateInput) {
    const sb = createUserSupabaseClient(this.cfg, accessToken);
    const updates: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(payload)) {
      if (v === undefined) continue;
      updates[k] = typeof v === "string" ? normalizeNullableText(v) : v;
    }
    if (Object.keys(updates).length === 0) {
      const { data: current, error: getErr } = await sb
        .from("profiles")
        .select("id, full_name, phone, preferred_language, role, district, state, is_active")
        .eq("id", adminId)
        .single();
      if (getErr) throwAdminDbError("profiles", "select", getErr);
      return current;
    }
    const { data, error } = await sb
      .from("profiles")
      .update(updates)
      .eq("id", adminId)
      .select("id, full_name, phone, preferred_language, role, district, state, is_active")
      .single();
    if (error) throwAdminDbError("profiles", "update", error);
    await this.recordAudit(accessToken, adminId, "admin_profile:update", "profile", adminId, {
      updated_fields: Object.keys(updates).sort(),
    });
    return data;
  }

  async updateFarmer(
    accessToken: string,
    farmerId: string,
    adminId: string,
    payload: AdminFarmerUpdateInput,
  ) {
    const sb = createUserSupabaseClient(this.cfg, accessToken);
    const { data: existing, error: getErr } = await sb
      .from("profiles")
      .select("id, role, is_active")
      .eq("id", farmerId)
      .eq("role", "farmer")
      .maybeSingle();
    if (getErr) throwAdminDbError("profiles", "select", getErr);
    if (!existing) throw new NotFoundError("Farmer");

    const updates: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(payload)) {
      if (v === undefined) continue;
      updates[k] = typeof v === "string" ? normalizeNullableText(v) : v;
    }
    if (Object.keys(updates).length === 0) {
      return this.getFarmerDetail(accessToken, farmerId);
    }

    const { error: updErr } = await sb
      .from("profiles")
      .update(updates)
      .eq("id", farmerId)
      .eq("role", "farmer");
    if (updErr) throwAdminDbError("profiles", "update", updErr);

    const prevActive = (existing as { is_active: boolean }).is_active;
    const nextActive = typeof updates.is_active === "boolean" ? updates.is_active : prevActive;
    const action =
      nextActive !== prevActive
        ? nextActive
          ? "farmer:activate"
          : "farmer:deactivate"
        : "farmer:update";
    await this.recordAudit(accessToken, adminId, action, "profile", farmerId, {
      previous_is_active: prevActive,
      new_is_active: nextActive,
      updated_fields: Object.keys(updates).sort(),
    });
    return this.getFarmerDetail(accessToken, farmerId);
  }

  async listPlots(
    accessToken: string,
    filters: {
      q?: string;
      farm_id?: string;
      soil_type?: string;
      irrigation_type?: string;
      limit: number;
      offset: number;
    },
  ) {
    const sb = createUserSupabaseClient(this.cfg, accessToken);
    let query = sb
      .from("plots")
      .select(
        "id, farm_id, owner_id, name, area, area_unit, soil_type, irrigation_type, created_at",
        { count: "exact" },
      )
      .is("deleted_at", null);

    if (filters.farm_id) query = query.eq("farm_id", filters.farm_id);
    if (filters.soil_type?.trim()) query = query.ilike("soil_type", `%${filters.soil_type.trim()}%`);
    if (filters.irrigation_type?.trim()) {
      query = query.ilike("irrigation_type", `%${filters.irrigation_type.trim()}%`);
    }
    if (filters.q?.trim()) {
      const safe = filters.q.trim().replace(/,/g, " ");
      query = query.or(
        `name.ilike.%${safe}%,soil_type.ilike.%${safe}%,irrigation_type.ilike.%${safe}%`,
      );
    }

    const { data, error, count } = await query
      .order("created_at", { ascending: false })
      .range(filters.offset, filters.offset + filters.limit - 1);
    if (error) throwAdminDbError("plots", "select", error);

    const rows = (data ?? []) as Array<
      Record<string, unknown> & { id: string; farm_id: string; owner_id: string }
    >;
    const farmIds = [...new Set(rows.map((r) => r.farm_id))];
    const ownerIds = [...new Set(rows.map((r) => r.owner_id))];

    const [farmsRes, ownersRes] = await Promise.all([
      farmIds.length > 0
        ? sb.from("farms").select("id, name").in("id", farmIds)
        : Promise.resolve({ data: [], error: null }),
      ownerIds.length > 0
        ? sb.from("profiles").select("id, full_name").in("id", ownerIds)
        : Promise.resolve({ data: [], error: null }),
    ]);

    const farmMap = new Map<string, string>();
    for (const f of (farmsRes.data ?? []) as Array<{ id: string; name: string }>) {
      farmMap.set(f.id, f.name);
    }
    const ownerMap = new Map<string, string>();
    for (const o of (ownersRes.data ?? []) as Array<{ id: string; full_name: string }>) {
      ownerMap.set(o.id, o.full_name);
    }

    const items = await Promise.all(
      rows.map(async (pl) => {
        const { count: cropCount } = await sb
          .from("crops")
          .select("id", { count: "exact", head: true })
          .eq("plot_id", pl.id)
          .is("deleted_at", null);
        return {
          ...pl,
          farm_name: farmMap.get(pl.farm_id) ?? null,
          owner_name: ownerMap.get(pl.owner_id) ?? null,
          crop_count: cropCount ?? 0,
        };
      }),
    );

    return { total: count ?? 0, limit: filters.limit, offset: filters.offset, items };
  }

  async listCrops(
    accessToken: string,
    filters: { q?: string; status?: string; plot_id?: string; limit: number; offset: number },
  ) {
    const sb = createUserSupabaseClient(this.cfg, accessToken);
    let query = sb
      .from("crops")
      .select(
        "id, plot_id, owner_id, crop_name, variety, sowing_date, current_stage, status, created_at",
        { count: "exact" },
      )
      .is("deleted_at", null);

    if (filters.plot_id) query = query.eq("plot_id", filters.plot_id);
    if (filters.status) query = query.eq("status", filters.status);
    if (filters.q?.trim()) {
      const safe = filters.q.trim().replace(/,/g, " ");
      query = query.or(
        `crop_name.ilike.%${safe}%,variety.ilike.%${safe}%,current_stage.ilike.%${safe}%`,
      );
    }

    const { data, error, count } = await query
      .order("created_at", { ascending: false })
      .range(filters.offset, filters.offset + filters.limit - 1);
    if (error) throwAdminDbError("crops", "select", error);

    const rows = (data ?? []) as Array<
      Record<string, unknown> & { id: string; plot_id: string; owner_id: string }
    >;
    const plotIds = [...new Set(rows.map((r) => r.plot_id))];
    const ownerIds = [...new Set(rows.map((r) => r.owner_id))];

    const [plotsRes, ownersRes] = await Promise.all([
      plotIds.length > 0
        ? sb.from("plots").select("id, name, farm_id").in("id", plotIds)
        : Promise.resolve({ data: [], error: null }),
      ownerIds.length > 0
        ? sb.from("profiles").select("id, full_name").in("id", ownerIds)
        : Promise.resolve({ data: [], error: null }),
    ]);

    const plotMap = new Map<string, { name: string; farm_id: string }>();
    const farmIds = new Set<string>();
    for (const pl of (plotsRes.data ?? []) as Array<{ id: string; name: string; farm_id: string }>) {
      plotMap.set(pl.id, { name: pl.name, farm_id: pl.farm_id });
      farmIds.add(pl.farm_id);
    }
    const farmRes =
      farmIds.size > 0
        ? await sb.from("farms").select("id, name").in("id", [...farmIds])
        : { data: [], error: null };
    const farmMap = new Map<string, string>();
    for (const f of (farmRes.data ?? []) as Array<{ id: string; name: string }>) {
      farmMap.set(f.id, f.name);
    }
    const ownerMap = new Map<string, string>();
    for (const o of (ownersRes.data ?? []) as Array<{ id: string; full_name: string }>) {
      ownerMap.set(o.id, o.full_name);
    }

    const items = rows.map((c) => {
      const plot = plotMap.get(c.plot_id);
      return {
        ...c,
        plot_name: plot?.name ?? null,
        farm_id: plot?.farm_id ?? null,
        farm_name: plot?.farm_id ? (farmMap.get(plot.farm_id) ?? null) : null,
        owner_name: ownerMap.get(c.owner_id) ?? null,
      };
    });

    return { total: count ?? 0, limit: filters.limit, offset: filters.offset, items };
  }

  async getAnalytics(
    accessToken: string,
    filters: { date_from?: string; date_to?: string },
  ): Promise<AdminAnalyticsResult> {
    const sb = createUserSupabaseClient(this.cfg, accessToken);
    const fromIso = filters.date_from ? `${filters.date_from}T00:00:00.000Z` : null;
    const toIso = filters.date_to ? `${filters.date_to}T23:59:59.999Z` : null;

    let farmersQ = sb
      .from("profiles")
      .select("id, preferred_language, created_at")
      .eq("role", "farmer");
    let farmsQ = sb.from("farms").select("id, state, created_at").is("deleted_at", null);
    let scansQ = sb
      .from("scan_reports")
      .select("id, predicted_issue, review_status, is_low_confidence, confidence, crop_id, created_at")
      .is("deleted_at", null);
    const cropsQ = sb.from("crops").select("crop_name").is("deleted_at", null);
    let expensesQ = sb
      .from("expenses")
      .select("amount_inr, expense_date")
      .is("deleted_at", null);

    if (fromIso) {
      farmersQ = farmersQ.gte("created_at", fromIso);
      farmsQ = farmsQ.gte("created_at", fromIso);
      scansQ = scansQ.gte("created_at", fromIso);
      expensesQ = expensesQ.gte("expense_date", filters.date_from!);
    }
    if (toIso) {
      farmersQ = farmersQ.lte("created_at", toIso);
      farmsQ = farmsQ.lte("created_at", toIso);
      scansQ = scansQ.lte("created_at", toIso);
      expensesQ = expensesQ.lte("expense_date", filters.date_to!);
    }

    const [farmersRes, farmsRes, scansRes, cropsRes, expensesRes] = await Promise.all([
      farmersQ.limit(1000),
      farmsQ.limit(1000),
      scansQ.limit(1000),
      cropsQ.limit(1000),
      expensesQ.limit(1000),
    ]);

    if (farmersRes.error) throwAdminDbError("profiles", "select", farmersRes.error);
    if (farmsRes.error) throwAdminDbError("farms", "select", farmsRes.error);
    if (scansRes.error) throwAdminDbError("scan_reports", "select", scansRes.error);
    if (cropsRes.error) throwAdminDbError("crops", "select", cropsRes.error);

    const farmers = (farmersRes.data ?? []) as Array<{
      preferred_language: string | null;
      created_at?: string;
    }>;
    const farms = (farmsRes.data ?? []) as Array<{ state: string | null }>;
    const scans = (scansRes.data ?? []) as Array<{
      predicted_issue: string;
      review_status: string;
      is_low_confidence: boolean;
      confidence: number | null;
      created_at: string;
    }>;
    const crops = (cropsRes.data ?? []) as Array<{ crop_name: string }>;
    const expenses = (expensesRes.error ? [] : (expensesRes.data ?? [])) as Array<{
      amount_inr: number | string | null;
      expense_date: string | null;
    }>;

    const byDay = new Map<string, number>();
    const farmersByDayMap = new Map<string, number>();
    const byStatus = new Map<string, number>();
    const byIssue = new Map<string, number>();
    const byConfidence = new Map<string, number>([
      ["High (80%+)", 0],
      ["Medium (60-79%)", 0],
      ["Low (<60%)", 0],
    ]);
    let pendingCount = 0;
    let reviewedCount = 0;
    let flaggedCount = 0;
    let lowConfCount = 0;

    for (const s of scans) {
      const day = s.created_at.slice(0, 10);
      byDay.set(day, (byDay.get(day) ?? 0) + 1);
      byStatus.set(s.review_status, (byStatus.get(s.review_status) ?? 0) + 1);
      byIssue.set(s.predicted_issue, (byIssue.get(s.predicted_issue) ?? 0) + 1);
      if (s.review_status === "pending_review") pendingCount += 1;
      if (s.review_status === "reviewed") reviewedCount += 1;
      if (s.review_status === "flagged") flaggedCount += 1;
      if (s.is_low_confidence) lowConfCount += 1;

      const rawConf = typeof s.confidence === "number" ? s.confidence : 0;
      const pct = rawConf <= 1 ? rawConf * 100 : rawConf;
      if (pct >= 80) {
        byConfidence.set("High (80%+)", (byConfidence.get("High (80%+)") ?? 0) + 1);
      } else if (pct >= 60) {
        byConfidence.set("Medium (60-79%)", (byConfidence.get("Medium (60-79%)") ?? 0) + 1);
      } else {
        byConfidence.set("Low (<60%)", (byConfidence.get("Low (<60%)") ?? 0) + 1);
      }
    }

    for (const f of farmers) {
      if (f.created_at) {
        const day = f.created_at.slice(0, 10);
        farmersByDayMap.set(day, (farmersByDayMap.get(day) ?? 0) + 1);
      }
    }

    const byMonth = new Map<string, number>();
    for (const ex of expenses) {
      if (!ex.expense_date) continue;
      const month = ex.expense_date.slice(0, 7);
      const amt = Number(ex.amount_inr ?? 0);
      if (Number.isFinite(amt)) {
        byMonth.set(month, (byMonth.get(month) ?? 0) + amt);
      }
    }

    // Build continuous 14-day timeline (ending at date_to or today) so charts render smooth trends
    const endDate = filters.date_to ? new Date(`${filters.date_to}T00:00:00.000Z`) : new Date();
    const startDate = filters.date_from
      ? new Date(`${filters.date_from}T00:00:00.000Z`)
      : new Date(endDate.getTime() - 13 * 86_400_000);
    const continuousDays: string[] = [];
    const cursor = new Date(startDate);
    let guard = 0;
    while (cursor <= endDate && guard < 31) {
      continuousDays.push(cursor.toISOString().slice(0, 10));
      cursor.setUTCDate(cursor.getUTCDate() + 1);
      guard += 1;
    }
    const scansTimeline = continuousDays.map((date) => ({ date, count: byDay.get(date) ?? 0 }));
    const farmersTimeline = continuousDays.map((date) => ({
      date,
      count: farmersByDayMap.get(date) ?? 0,
    }));

    const byCrop = new Map<string, number>();
    for (const c of crops) {
      const name = c.crop_name.trim() || "Unknown";
      byCrop.set(name, (byCrop.get(name) ?? 0) + 1);
    }

    const byLang = new Map<string, number>();
    for (const f of farmers) {
      const lang = f.preferred_language || "en";
      byLang.set(lang, (byLang.get(lang) ?? 0) + 1);
    }

    const byState = new Map<string, number>();
    for (const fm of farms) {
      const st = fm.state?.trim() || "Unspecified";
      byState.set(st, (byState.get(st) ?? 0) + 1);
    }

    return {
      date_from: filters.date_from ?? null,
      date_to: filters.date_to ?? null,
      summary: {
        new_farmers: farmers.length,
        new_farms: farms.length,
        scans_in_range: scans.length,
        pending_reviews_in_range: pendingCount,
        reviewed_scans_in_range: reviewedCount,
        flagged_scans_in_range: flaggedCount,
        low_confidence_scans_in_range: lowConfCount,
      },
      scans_by_day: scansTimeline,
      farmers_by_day: farmersTimeline,
      scans_by_confidence: [...byConfidence.entries()].map(([bucket, count]) => ({ bucket, count })),
      expenses_by_month: [...byMonth.entries()]
        .sort(([a], [b]) => a.localeCompare(b))
        .slice(-6)
        .map(([month, total_inr]) => ({ month, total_inr: Math.round(total_inr) })),
      scans_by_review_status: [...byStatus.entries()]
        .sort(([, a], [, b]) => b - a)
        .map(([status, count]) => ({ status, count })),
      top_predicted_issues: [...byIssue.entries()]
        .sort(([, a], [, b]) => b - a)
        .slice(0, 8)
        .map(([issue, count]) => ({ issue, count })),
      top_crops: [...byCrop.entries()]
        .sort(([, a], [, b]) => b - a)
        .slice(0, 8)
        .map(([crop_name, count]) => ({ crop_name, count })),
      farmers_by_language: [...byLang.entries()]
        .sort(([, a], [, b]) => b - a)
        .map(([language, count]) => ({ language, count })),
      farms_by_state: [...byState.entries()]
        .sort(([, a], [, b]) => b - a)
        .slice(0, 8)
        .map(([state, count]) => ({ state, count })),
    };
  }

  async recordExportAudit(
    accessToken: string,
    adminId: string,
    exportType: "farmers" | "farms" | "scans",
    rowCount: number,
  ) {
    await this.recordAudit(accessToken, adminId, `export:${exportType}_csv`, "export", null, {
      export_type: exportType,
      row_count: rowCount,
    });
  }

  async deleteDisease(accessToken: string, diseaseId: string, adminId: string) {
    const sb = createUserSupabaseClient(this.cfg, accessToken);
    const { data: existing, error: getErr } = await sb
      .from("disease_knowledge")
      .select("id, crop_name, disease_name, language")
      .eq("id", diseaseId)
      .maybeSingle();
    if (getErr) throwAdminDbError("disease_knowledge", "select", getErr);
    if (!existing) throw new NotFoundError("Disease knowledge entry");

    const { error: delErr } = await sb.from("disease_knowledge").delete().eq("id", diseaseId);
    if (delErr) throwAdminDbError("disease_knowledge", "delete", delErr);

    const row = existing as { crop_name: string; disease_name: string; language: string };
    await this.recordAudit(accessToken, adminId, "disease_knowledge:delete", "disease_knowledge", diseaseId, {
      crop_name: row.crop_name,
      disease_name: row.disease_name,
      language: row.language,
    });
  }

  async deleteAdvisory(accessToken: string, advisoryId: string, adminId: string) {
    const sb = createUserSupabaseClient(this.cfg, accessToken);
    const { data: existing, error: getErr } = await sb
      .from("advisory_content")
      .select("id, title, language, review_status")
      .eq("id", advisoryId)
      .maybeSingle();
    if (getErr) throwAdminDbError("advisory_content", "select", getErr);
    if (!existing) throw new NotFoundError("Advisory");

    const { error: delErr } = await sb.from("advisory_content").delete().eq("id", advisoryId);
    if (delErr) throwAdminDbError("advisory_content", "delete", delErr);

    const row = existing as { title: string; language: string; review_status: string };
    await this.recordAudit(accessToken, adminId, "advisory:delete", "advisory_content", advisoryId, {
      title: row.title,
      language: row.language,
      review_status: row.review_status,
    });
  }

  async deleteBlog(accessToken: string, blogId: string, adminId: string) {
    const sb = createUserSupabaseClient(this.cfg, accessToken);
    const { data: existing, error: getErr } = await sb
      .from("blog_posts")
      .select("id, slug, language, title")
      .eq("id", blogId)
      .maybeSingle();
    if (getErr) throwAdminDbError("blog_posts", "select", getErr);
    if (!existing) throw new NotFoundError("Blog post");

    const { error: delErr } = await sb.from("blog_posts").delete().eq("id", blogId);
    if (delErr) throwAdminDbError("blog_posts", "delete", delErr);

    const row = existing as { slug: string; language: string; title: string };
    await this.recordAudit(accessToken, adminId, "blog_post:delete", "blog_post", blogId, {
      slug: row.slug,
      language: row.language,
      title: row.title,
    });
  }

  async getAiMonitoring(accessToken: string): Promise<AdminAiMonitoringResult> {
    const sb = createUserSupabaseClient(this.cfg, accessToken);
    const { data, error } = await sb
      .from("scan_reports")
      .select("model_version, is_low_confidence, review_status, created_at")
      .is("deleted_at", null)
      .order("created_at", { ascending: false })
      .limit(1000);
    if (error) throwAdminDbError("scan_reports", "select", error);

    const rows = (data ?? []) as Array<{
      model_version: string;
      is_low_confidence: boolean;
      review_status: string;
      created_at: string;
    }>;
    const now = Date.now();
    const dayMs = 24 * 60 * 60 * 1000;
    let last24h = 0;
    let last7d = 0;
    let lowConf = 0;
    let reviewed = 0;
    let pending = 0;
    let flagged = 0;
    const models = new Map<string, number>();

    for (const r of rows) {
      const age = now - new Date(r.created_at).getTime();
      if (age <= dayMs) last24h += 1;
      if (age <= 7 * dayMs) last7d += 1;
      if (r.is_low_confidence) lowConf += 1;
      if (r.review_status === "reviewed") reviewed += 1;
      if (r.review_status === "pending_review") pending += 1;
      if (r.review_status === "flagged") flagged += 1;
      const mv = r.model_version || "unknown";
      models.set(mv, (models.get(mv) ?? 0) + 1);
    }

    return {
      total_scans: rows.length,
      scans_last_24h: last24h,
      scans_last_7d: last7d,
      low_confidence_count: lowConf,
      low_confidence_rate_pct: rows.length > 0 ? Number(((lowConf / rows.length) * 100).toFixed(1)) : 0,
      reviewed_count: reviewed,
      pending_review_count: pending,
      flagged_count: flagged,
      models_in_use: [...models.entries()]
        .sort(([, a], [, b]) => b - a)
        .map(([model_version, count]) => ({ model_version, count })),
    };
  }

  async getLifecycleAnalytics(accessToken: string): Promise<AdminLifecycleAnalyticsResult> {
    const sb = createUserSupabaseClient(this.cfg, accessToken);
    const [cropsRes, diaryRes, expRes] = await Promise.all([
      sb.from("crops").select("status, current_stage").is("deleted_at", null).limit(1000),
      sb.from("farm_diary").select("activity_type").limit(1000),
      sb.from("expenses").select("category, amount, currency").limit(1000),
    ]);
    if (cropsRes.error) throwAdminDbError("crops", "select", cropsRes.error);
    if (diaryRes.error) throwAdminDbError("farm_diary", "select", diaryRes.error);
    if (expRes.error) throwAdminDbError("expenses", "select", expRes.error);

    const byStatus = new Map<string, number>();
    const byStage = new Map<string, number>();
    let activeCrops = 0;
    let harvestedCrops = 0;
    for (const c of (cropsRes.data ?? []) as Array<{ status: string; current_stage: string | null }>) {
      byStatus.set(c.status, (byStatus.get(c.status) ?? 0) + 1);
      const stg = c.current_stage?.trim() || "Unspecified";
      byStage.set(stg, (byStage.get(stg) ?? 0) + 1);
      if (c.status === "active") activeCrops += 1;
      if (c.status === "harvested") harvestedCrops += 1;
    }

    const byActivity = new Map<string, number>();
    const diaryRows = (diaryRes.data ?? []) as Array<{ activity_type: string }>;
    for (const d of diaryRows) {
      const key = d.activity_type.trim().toLowerCase() || "other";
      byActivity.set(key, (byActivity.get(key) ?? 0) + 1);
    }

    const incomeCats = new Set(["crop_sales", "harvest_sales", "other_income", "income", "harvest_income"]);
    let totalIncome = 0;
    let totalExpenses = 0;
    let currency = "INR";
    for (const e of (expRes.data ?? []) as Array<{ category: string; amount: number | string; currency: string }>) {
      const amt = Number(e.amount ?? 0);
      if (!Number.isFinite(amt)) continue;
      if (e.currency) currency = e.currency;
      if (incomeCats.has(e.category.trim().toLowerCase())) totalIncome += amt;
      else totalExpenses += amt;
    }

    return {
      active_crops: activeCrops,
      harvested_crops: harvestedCrops,
      crops_by_status: [...byStatus.entries()].sort(([, a], [, b]) => b - a).map(([status, count]) => ({ status, count })),
      crops_by_stage: [...byStage.entries()].sort(([, a], [, b]) => b - a).map(([stage, count]) => ({ stage, count })),
      total_activities: diaryRows.length,
      activities_by_type: [...byActivity.entries()]
        .sort(([, a], [, b]) => b - a)
        .map(([activity_type, count]) => ({ activity_type, count })),
      total_platform_income: Number(totalIncome.toFixed(2)),
      total_platform_expenses: Number(totalExpenses.toFixed(2)),
      currency,
    };
  }

  async listContactMessages(
    accessToken: string,
    filters: {
      status?: string;
      is_read?: boolean;
      date_from?: string;
      date_to?: string;
      q?: string;
      limit: number;
      offset: number;
    },
  ): Promise<{ total: number; limit: number; offset: number; items: unknown[] }> {
    const sb = createUserSupabaseClient(this.cfg, accessToken);
    let q = sb
      .from("contact_messages")
      .select(
        "id, name, email, mobile_number, subject, message, category, language, status, is_read, admin_notes, email_notification_status, created_at, updated_at",
        { count: "exact" },
      );

    if (filters.status) q = q.eq("status", filters.status);
    if (filters.is_read !== undefined) q = q.eq("is_read", filters.is_read);
    if (filters.date_from) q = q.gte("created_at", filters.date_from);
    if (filters.date_to) q = q.lte("created_at", filters.date_to);
    if (filters.q?.trim()) {
      const term = `%${filters.q.trim()}%`;
      q = q.or(`name.ilike.${term},email.ilike.${term},mobile_number.ilike.${term},subject.ilike.${term}`);
    }

    const { data, count, error } = await q
      .order("created_at", { ascending: false })
      .range(filters.offset, filters.offset + filters.limit - 1);
    if (error) throwAdminDbError("contact_messages", "select", error);
    return { total: count ?? 0, limit: filters.limit, offset: filters.offset, items: data ?? [] };
  }

  async getContactMessageDetail(accessToken: string, messageId: string): Promise<unknown | null> {
    const sb = createUserSupabaseClient(this.cfg, accessToken);
    const { data, error } = await sb
      .from("contact_messages")
      .select(
        "id, name, email, mobile_number, subject, message, category, language, status, is_read, admin_notes, email_notification_status, created_at, updated_at",
      )
      .eq("id", messageId)
      .maybeSingle();
    if (error) throwAdminDbError("contact_messages", "select", error);
    return data ?? null;
  }

  async updateContactMessage(
    accessToken: string,
    messageId: string,
    adminId: string,
    payload: ContactMessageUpdateInput,
  ): Promise<unknown> {
    const sb = createUserSupabaseClient(this.cfg, accessToken);
    const existing = await this.getContactMessageDetail(accessToken, messageId);
    if (!existing) throw new NotFoundError("Contact message");

    const updates: Record<string, unknown> = {};
    if (payload.status !== undefined) updates.status = payload.status;
    if (payload.is_read !== undefined) updates.is_read = payload.is_read;
    if (payload.admin_notes !== undefined) updates.admin_notes = normalizeNullableText(payload.admin_notes);

    const { data, error } = await sb
      .from("contact_messages")
      .update(updates)
      .eq("id", messageId)
      .select(
        "id, name, email, mobile_number, subject, message, category, language, status, is_read, admin_notes, email_notification_status, created_at, updated_at",
      )
      .single();
    if (error) throwAdminDbError("contact_messages", "update", error);

    await this.recordAudit(accessToken, adminId, "contact_message_updated", "contact_message", messageId, updates);
    return data;
  }

  async deleteContactMessage(accessToken: string, messageId: string, adminId: string): Promise<void> {
    const sb = createUserSupabaseClient(this.cfg, accessToken);
    const existing = await this.getContactMessageDetail(accessToken, messageId);
    if (!existing) throw new NotFoundError("Contact message");
    const { error } = await sb.from("contact_messages").delete().eq("id", messageId);
    if (error) throwAdminDbError("contact_messages", "delete", error);
    await this.recordAudit(accessToken, adminId, "contact_message_deleted", "contact_message", messageId, {});
  }

  async listAnnouncements(
    accessToken: string,
    filters: { language?: string; status?: string; q?: string; limit: number; offset: number },
  ): Promise<{ total: number; limit: number; offset: number; items: unknown[] }> {
    const sb = createUserSupabaseClient(this.cfg, accessToken);
    let q = sb
      .from("announcements")
      .select(
        "id, slug, title, short_description, full_description, category, featured_image, language, priority, status, cta_text, cta_url, start_date, end_date, published_at, created_at, updated_at",
        { count: "exact" },
      );
    if (filters.language) q = q.eq("language", filters.language);
    if (filters.status) q = q.eq("status", filters.status);
    if (filters.q?.trim()) {
      const term = `%${filters.q.trim()}%`;
      q = q.or(`title.ilike.${term},short_description.ilike.${term},slug.ilike.${term}`);
    }
    const { data, count, error } = await q
      .order("created_at", { ascending: false })
      .range(filters.offset, filters.offset + filters.limit - 1);
    if (error) throwAdminDbError("announcements", "select", error);
    return { total: count ?? 0, limit: filters.limit, offset: filters.offset, items: data ?? [] };
  }

  async createAnnouncement(
    accessToken: string,
    adminId: string,
    payload: AnnouncementCreateInput,
  ): Promise<unknown> {
    const sb = createUserSupabaseClient(this.cfg, accessToken);
    const id = crypto.randomUUID();
    const { data, error } = await sb
      .from("announcements")
      .insert({
        id,
        slug: payload.slug.trim().toLowerCase(),
        title: payload.title.trim(),
        short_description: payload.short_description.trim(),
        full_description: payload.full_description.trim(),
        category: payload.category,
        featured_image: normalizeNullableText(payload.featured_image),
        language: payload.language,
        priority: payload.priority,
        status: payload.status,
        cta_text: normalizeNullableText(payload.cta_text),
        cta_url: normalizeNullableText(payload.cta_url),
        start_date: payload.start_date ?? null,
        end_date: payload.end_date ?? null,
        published_at: payload.status === "published" ? new Date().toISOString() : null,
      })
      .select("*")
      .single();
    if (error) throwAdminDbError("announcements", "insert", error);
    await this.recordAudit(accessToken, adminId, "announcement_created", "announcement", id, { slug: payload.slug });
    return data;
  }

  async updateAnnouncement(
    accessToken: string,
    announcementId: string,
    adminId: string,
    payload: AnnouncementUpdateInput,
  ): Promise<unknown> {
    const sb = createUserSupabaseClient(this.cfg, accessToken);
    const updates: Record<string, unknown> = { ...payload };
    if (payload.status === "published") {
      updates.published_at = new Date().toISOString();
    }
    const { data, error } = await sb
      .from("announcements")
      .update(updates)
      .eq("id", announcementId)
      .select("*")
      .maybeSingle();
    if (error) throwAdminDbError("announcements", "update", error);
    if (!data) throw new NotFoundError("Announcement");
    await this.recordAudit(accessToken, adminId, "announcement_updated", "announcement", announcementId, {});
    return data;
  }

  async deleteAnnouncement(accessToken: string, announcementId: string, adminId: string): Promise<void> {
    const sb = createUserSupabaseClient(this.cfg, accessToken);
    const { error } = await sb.from("announcements").delete().eq("id", announcementId);
    if (error) throwAdminDbError("announcements", "delete", error);
    await this.recordAudit(accessToken, adminId, "announcement_deleted", "announcement", announcementId, {});
  }
}
