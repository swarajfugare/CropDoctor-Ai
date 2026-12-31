import { SignJWT } from "jose";
import { describe, expect, it } from "vitest";
import { buildApp } from "../src/app.js";
import { loadConfig } from "../src/config/env.js";
import {
  AdminAiMonitoringResult,
  AdminAnalyticsResult,
  AdminLifecycleAnalyticsResult,
  AdminOverviewResult,
  AdminRepository,
  AuditLogItemResult,
} from "../src/repositories/adminRepo.js";
import { ProfileRecord, ProfileRepository } from "../src/repositories/profileRepo.js";
import {
  AdminFarmerUpdateInput,
  AdminSelfUpdateInput,
  AdvisoryCreateInput,
  AdvisoryUpdateInput,
  BlogCreateInput,
  BlogUpdateInput,
  DiseaseCreateInput,
  DiseaseUpdateInput,
  ScanReviewInput,
} from "../src/schemas/api.js";
import {
  AppError,
  ConflictError,
  NotFoundError,
  ServiceUnavailableError,
  ValidationError,
} from "../src/utils/errors.js";

const JWT_SECRET = "test-secret-key-at-least-32-chars-long";
const ADMIN_ID = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const INACTIVE_ADMIN_ID = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const FARMER_ID = "11111111-1111-4111-8111-111111111111";

async function signJwt(sub: string) {
  const key = new TextEncoder().encode(JWT_SECRET);
  const now = Math.floor(Date.now() / 1000);
  return new SignJWT({ email: `${sub}@example.com`, role: "authenticated" })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(sub)
    .setAudience("authenticated")
    .setIssuedAt(now - 60)
    .setExpirationTime(now + 3600)
    .sign(key);
}

class MemProfileRepo implements ProfileRepository {
  async getById(userId: string): Promise<ProfileRecord | null> {
    const now = new Date().toISOString();
    if (userId === "00000000-0000-4000-8000-000000000000") return null;
    if (userId === ADMIN_ID) {
      return {
        id: userId,
        full_name: "Super Admin",
        phone: null,
        preferred_language: "en",
        role: "super_admin",
        district: null,
        state: null,
        is_active: true,
        created_at: now,
        updated_at: now,
      };
    }
    if (userId === INACTIVE_ADMIN_ID) {
      return {
        id: userId,
        full_name: "Suspended Admin",
        phone: null,
        preferred_language: "en",
        role: "super_admin",
        district: null,
        state: null,
        is_active: false,
        created_at: now,
        updated_at: now,
      };
    }
    return {
      id: userId,
      full_name: "Farmer User",
      phone: null,
      preferred_language: "mr",
      role: "farmer",
      district: "Pune",
      state: "Maharashtra",
      is_active: true,
      created_at: now,
      updated_at: now,
    };
  }
  async update(userId: string): Promise<ProfileRecord> {
    return (await this.getById(userId))!;
  }
}

class MemAdminRepo implements AdminRepository {
  audits: AuditLogItemResult[] = [];
  scans = new Map<
    string,
    {
      id: string;
      owner_id: string;
      farm_id: string;
      crop_id: string | null;
      predicted_issue: string;
      confidence: number;
      model_version: string;
      is_low_confidence: boolean;
      review_status: string;
      admin_notes: string | null;
      created_at: string;
      updated_at: string;
    }
  >();
  diseases = new Map<
    string,
    {
      id: string;
      crop_name: string;
      disease_name: string;
      symptoms: string;
      prevention: string | null;
      advisory: string | null;
      source_url: string | null;
      reviewed_by: string | null;
      reviewed_at: string | null;
      language: string;
      is_published: boolean;
      created_at: string;
      updated_at: string;
    }
  >();
  advisories = new Map<
    string,
    {
      id: string;
      disease_id: string;
      language: string;
      title: string;
      content: string;
      safety_note: string | null;
      region: string | null;
      review_status: string;
      created_at: string;
      updated_at: string;
    }
  >();
  blogs = new Map<
    string,
    {
      id: string;
      slug: string;
      language: string;
      title: string;
      summary: string | null;
      body: string;
      cover_image: string | null;
      status: string;
      published_at: string | null;
      seo_title: string | null;
      meta_description: string | null;
      created_at: string;
      updated_at: string;
    }
  >();
  failOverview = false;

  private addAudit(
    adminId: string,
    action: string,
    targetType: string,
    targetId: string,
    metadata: Record<string, unknown>,
  ): AuditLogItemResult {
    const entry: AuditLogItemResult = {
      id: crypto.randomUUID(),
      admin_id: adminId,
      action,
      target_type: targetType,
      target_id: targetId,
      metadata,
      created_at: new Date().toISOString(),
    };
    this.audits.unshift(entry);
    return entry;
  }

  async getOverview(): Promise<AdminOverviewResult> {
    if (this.failOverview) throw new Error("DB connection failed");
    return {
      total_farmers: 1,
      total_farms: 1,
      total_plots: 1,
      total_crops: 1,
      total_scans: this.scans.size,
      pending_scan_reviews: [...this.scans.values()].filter(
        (s) => s.review_status === "pending_review",
      ).length,
      published_diseases: [...this.diseases.values()].filter((d) => d.is_published).length,
      approved_advisories: [...this.advisories.values()].filter(
        (a) => a.review_status === "approved",
      ).length,
      ai_model_ready: true,
      model_version: "gemini:gemini-2.5-flash",
    };
  }
  farmerActive = true;
  farmerName = "Farmer User";
  adminName = "Super Admin";

  async updateAdminSelf(_t: string, adminId: string, payload: AdminSelfUpdateInput) {
    if (payload.full_name) this.adminName = payload.full_name;
    this.addAudit(adminId, "admin_profile:update", "profile", adminId, {
      updated_fields: Object.keys(payload),
    });
    return {
      id: adminId,
      full_name: this.adminName,
      phone: payload.phone ?? null,
      preferred_language: payload.preferred_language ?? "en",
      role: "super_admin",
      district: payload.district ?? null,
      state: payload.state ?? null,
      is_active: true,
    };
  }

  async listAuditLogs(
    _t: string,
    limit: number,
    filters?: { action?: string; target_type?: string },
  ) {
    return this.audits
      .filter((a) => (!filters?.action || a.action === filters.action))
      .filter((a) => (!filters?.target_type || a.target_type === filters.target_type))
      .slice(0, limit);
  }
  async listFarmers(_t: string, f: { limit: number; offset: number }) {
    return {
      total: 1,
      limit: f.limit,
      offset: f.offset,
      items: [
        {
          id: FARMER_ID,
          full_name: this.farmerName,
          phone: null,
          preferred_language: "mr",
          district: "Pune",
          state: "Maharashtra",
          is_active: this.farmerActive,
          farm_count: 1,
          scan_count: 0,
          created_at: "2026-06-01T00:00:00.000Z",
        },
      ],
    };
  }
  async getFarmerDetail(_t: string, farmerId: string) {
    if (farmerId !== FARMER_ID) return null;
    return {
      id: FARMER_ID,
      full_name: this.farmerName,
      is_active: this.farmerActive,
      scan_count: 0,
      farms: [],
    };
  }
  async updateFarmer(
    _t: string,
    farmerId: string,
    adminId: string,
    payload: AdminFarmerUpdateInput,
  ) {
    if (farmerId !== FARMER_ID) throw new NotFoundError("Farmer");
    const prev = this.farmerActive;
    if (typeof payload.is_active === "boolean") this.farmerActive = payload.is_active;
    if (typeof payload.full_name === "string") this.farmerName = payload.full_name;
    this.addAudit(
      adminId,
      this.farmerActive !== prev
        ? this.farmerActive
          ? "farmer:activate"
          : "farmer:deactivate"
        : "farmer:update",
      "profile",
      farmerId,
      { previous_is_active: prev, new_is_active: this.farmerActive },
    );
    return this.getFarmerDetail(_t, farmerId);
  }
  async listFarms(_t: string, f: { limit: number; offset: number }) {
    return { total: 0, limit: f.limit, offset: f.offset, items: [] };
  }
  async getFarmDetail() {
    return null;
  }
  async listPlots(_t: string, f: { q?: string; limit: number; offset: number }) {
    const all = [
      {
        id: "33333333-3333-4333-8333-333333333333",
        farm_id: "22222222-2222-4222-8222-222222222222",
        owner_id: FARMER_ID,
        name: "North Plot",
        area: 2.5,
        area_unit: "acre",
        soil_type: "Black Cotton",
        irrigation_type: "Drip",
        farm_name: "Demo Farm",
        owner_name: this.farmerName,
        crop_count: 1,
        created_at: "2026-06-01T00:00:00.000Z",
      },
    ].filter((p) => !f.q || p.name.toLowerCase().includes(f.q.toLowerCase()));
    return { total: all.length, limit: f.limit, offset: f.offset, items: all };
  }
  async listCrops(_t: string, f: { status?: string; limit: number; offset: number }) {
    const all = [
      {
        id: "44444444-4444-4444-8444-444444444444",
        plot_id: "33333333-3333-4333-8333-333333333333",
        owner_id: FARMER_ID,
        crop_name: "Tomato",
        variety: "Roma",
        sowing_date: "2026-06-01",
        current_stage: "vegetative",
        status: "active",
        plot_name: "North Plot",
        farm_id: "22222222-2222-4222-8222-222222222222",
        farm_name: "Demo Farm",
        owner_name: this.farmerName,
        created_at: "2026-06-01T00:00:00.000Z",
      },
    ].filter((c) => !f.status || c.status === f.status);
    return { total: all.length, limit: f.limit, offset: f.offset, items: all };
  }
  async getAnalytics(
    _t: string,
    filters: { date_from?: string; date_to?: string },
  ): Promise<AdminAnalyticsResult> {
    const scans = [...this.scans.values()];
    return {
      date_from: filters.date_from ?? null,
      date_to: filters.date_to ?? null,
      summary: {
        new_farmers: 1,
        new_farms: 1,
        scans_in_range: scans.length,
        pending_reviews_in_range: scans.filter((s) => s.review_status === "pending_review").length,
        reviewed_scans_in_range: scans.filter((s) => s.review_status === "reviewed").length,
        flagged_scans_in_range: scans.filter((s) => s.review_status === "flagged").length,
        low_confidence_scans_in_range: scans.filter((s) => s.is_low_confidence).length,
      },
      scans_by_day: scans.length > 0 ? [{ date: "2026-06-01", count: scans.length }] : [],
      scans_by_review_status: [{ status: "pending_review", count: scans.length }],
      top_predicted_issues: scans.length > 0 ? [{ issue: scans[0].predicted_issue, count: 1 }] : [],
      top_crops: [{ crop_name: "Tomato", count: 1 }],
      farmers_by_language: [{ language: "mr", count: 1 }],
      farms_by_state: [{ state: "Maharashtra", count: 1 }],
    };
  }
  async getAiMonitoring(): Promise<AdminAiMonitoringResult> {
    const scans = [...this.scans.values()];
    return {
      total_scans: scans.length,
      scans_last_24h: scans.length,
      scans_last_7d: scans.length,
      low_confidence_count: scans.filter((s) => s.is_low_confidence).length,
      low_confidence_rate_pct: 0,
      reviewed_count: scans.filter((s) => s.review_status === "reviewed").length,
      pending_review_count: scans.filter((s) => s.review_status === "pending_review").length,
      flagged_count: scans.filter((s) => s.review_status === "flagged").length,
      models_in_use: [],
    };
  }
  async getLifecycleAnalytics(): Promise<AdminLifecycleAnalyticsResult> {
    return {
      active_crops: 1,
      harvested_crops: 0,
      crops_by_status: [{ status: "active", count: 1 }],
      crops_by_stage: [{ stage: "vegetative", count: 1 }],
      total_activities: 2,
      activities_by_type: [{ activity_type: "irrigation", count: 2 }],
      total_platform_income: 1500,
      total_platform_expenses: 500,
      currency: "INR",
    };
  }
  async recordExportAudit(
    _t: string,
    adminId: string,
    exportType: "farmers" | "farms" | "scans",
    rowCount: number,
  ) {
    this.addAudit(adminId, `export:${exportType}_csv`, "export", exportType, {
      row_count: rowCount,
    });
  }
  async listScans(_t: string, f: { review_status?: string; limit: number; offset: number }) {
    const items = [...this.scans.values()].filter(
      (s) => !f.review_status || s.review_status === f.review_status,
    );
    return {
      total: items.length,
      limit: f.limit,
      offset: f.offset,
      items: items.slice(f.offset, f.offset + f.limit),
    };
  }
  async getScanDetail(_t: string, scanId: string) {
    const s = this.scans.get(scanId);
    if (!s) return null;
    return {
      ...s,
      image_signed_url: `https://signed.example.local/${s.id}`,
      image_url_expires_in_seconds: 900,
      feedback: [],
      review_history: this.audits.filter((a) => a.target_id === scanId),
    };
  }
  async reviewScan(_t: string, scanId: string, adminId: string, payload: ScanReviewInput) {
    const s = this.scans.get(scanId);
    if (!s) throw new NotFoundError("Scan report");
    if (payload.expected_review_status && s.review_status !== payload.expected_review_status) {
      throw new ConflictError("Scan status changed");
    }
    if (payload.action === "correct_classification" && !payload.reviewed_classification?.trim()) {
      throw new ValidationError("reviewed_classification is required");
    }
    const prev = s.review_status;
    const next =
      payload.action === "confirm_prediction" || payload.action === "correct_classification"
        ? "reviewed"
        : payload.action === "request_rescan"
          ? "pending_review"
          : "flagged";
    s.review_status = next;
    const audit = this.addAudit(adminId, `scan_review:${payload.action}`, "scan_report", scanId, {
      previous_review_status: prev,
      new_review_status: next,
      original_predicted_issue: s.predicted_issue,
      reviewed_classification: payload.reviewed_classification ?? s.predicted_issue,
    });
    return {
      scan_id: s.id,
      original_predicted_issue: s.predicted_issue,
      reviewed_classification: payload.reviewed_classification ?? s.predicted_issue,
      review_action: payload.action,
      review_status: next,
      reviewer_id: adminId,
      audit_log_id: audit.id,
      reviewed_at: audit.created_at,
    };
  }
  async listDiseases(_t: string, f: { is_published?: boolean; limit: number; offset: number }) {
    const items = [...this.diseases.values()].filter(
      (d) => f.is_published === undefined || d.is_published === f.is_published,
    );
    return { total: items.length, limit: f.limit, offset: f.offset, items };
  }
  async createDisease(_t: string, adminId: string, p: DiseaseCreateInput) {
    if (p.is_published && !p.reviewed_by?.trim()) {
      throw new ValidationError("Unreviewed disease cannot be published");
    }
    const now = new Date().toISOString();
    const row = {
      id: crypto.randomUUID(),
      crop_name: p.crop_name,
      disease_name: p.disease_name,
      symptoms: p.symptoms,
      prevention: p.prevention ?? null,
      advisory: p.advisory ?? null,
      source_url: p.source_url ?? null,
      reviewed_by: p.reviewed_by ?? null,
      reviewed_at: p.reviewed_by ? now : null,
      language: p.language,
      is_published: p.is_published,
      created_at: now,
      updated_at: now,
    };
    this.diseases.set(row.id, row);
    this.addAudit(adminId, "disease_knowledge:create", "disease_knowledge", row.id, {
      is_published: row.is_published,
    });
    return row;
  }
  async getDiseaseDetail(_t: string, diseaseId: string) {
    return this.diseases.get(diseaseId) ?? null;
  }
  async updateDisease(_t: string, diseaseId: string, adminId: string, p: DiseaseUpdateInput) {
    const row = this.diseases.get(diseaseId);
    if (!row) throw new NotFoundError("Disease knowledge entry");
    const next = { ...row, ...p, updated_at: new Date().toISOString() };
    if (next.is_published && !next.reviewed_by?.trim()) {
      throw new ValidationError("Unreviewed disease cannot be published");
    }
    this.diseases.set(diseaseId, next);
    this.addAudit(adminId, "disease_knowledge:update", "disease_knowledge", diseaseId, {
      is_published: next.is_published,
    });
    return next;
  }
  async deleteDisease(_t: string, diseaseId: string, adminId: string) {
    if (!this.diseases.has(diseaseId)) throw new NotFoundError("Disease knowledge entry");
    this.diseases.delete(diseaseId);
    this.addAudit(adminId, "disease_knowledge:delete", "disease_knowledge", diseaseId, {});
  }
  async listAdvisories(_t: string, f: { limit: number; offset: number }) {
    return { total: this.advisories.size, limit: f.limit, offset: f.offset, items: [...this.advisories.values()] };
  }
  async createAdvisory(_t: string, adminId: string, p: AdvisoryCreateInput) {
    if (p.review_status === "approved") {
      throw new ValidationError("Cannot create directly as approved");
    }
    const dis = this.diseases.get(p.disease_id);
    if (!dis) throw new NotFoundError("Disease knowledge entry");
    const now = new Date().toISOString();
    const row = {
      id: crypto.randomUUID(),
      disease_id: p.disease_id,
      language: p.language,
      title: p.title,
      content: p.content,
      safety_note: p.safety_note ?? null,
      region: p.region ?? null,
      review_status: p.review_status,
      created_at: now,
      updated_at: now,
    };
    this.advisories.set(row.id, row);
    this.addAudit(adminId, "advisory_content:create", "advisory_content", row.id, {
      new_review_status: row.review_status,
    });
    return { ...row, is_visible_to_farmers: false };
  }
  async getAdvisoryDetail(_t: string, advisoryId: string) {
    const row = this.advisories.get(advisoryId);
    if (!row) return null;
    const dis = this.diseases.get(row.disease_id);
    return {
      ...row,
      is_visible_to_farmers: row.review_status === "approved" && Boolean(dis?.is_published),
      audit_history: this.audits.filter((a) => a.target_id === advisoryId),
    };
  }
  async updateAdvisory(_t: string, advisoryId: string, adminId: string, p: AdvisoryUpdateInput) {
    const row = this.advisories.get(advisoryId);
    if (!row) throw new NotFoundError("Advisory");
    const nextStatus = p.review_status ?? row.review_status;
    if (row.review_status === "draft" && nextStatus === "approved") {
      throw new ValidationError("Cannot transition directly from draft to approved");
    }
    const next = { ...row, ...p, review_status: nextStatus, updated_at: new Date().toISOString() };
    this.advisories.set(advisoryId, next);
    this.addAudit(adminId, `advisory_content:status_${nextStatus}`, "advisory_content", advisoryId, {
      previous_review_status: row.review_status,
      new_review_status: nextStatus,
    });
    const dis = this.diseases.get(next.disease_id);
    return {
      ...next,
      is_visible_to_farmers: next.review_status === "approved" && Boolean(dis?.is_published),
    };
  }
  async deleteAdvisory(_t: string, advisoryId: string, adminId: string) {
    if (!this.advisories.has(advisoryId)) throw new NotFoundError("Advisory");
    this.advisories.delete(advisoryId);
    this.addAudit(adminId, "advisory:delete", "advisory_content", advisoryId, {});
  }
  async listBlogs(_t: string, f: { limit: number; offset: number }) {
    return { total: this.blogs.size, limit: f.limit, offset: f.offset, items: [...this.blogs.values()] };
  }
  async createBlog(_t: string, adminId: string, p: BlogCreateInput) {
    const slug = p.slug.trim().toLowerCase();
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) throw new ValidationError("Invalid slug");
    const dup = [...this.blogs.values()].find((b) => b.slug === slug && b.language === p.language);
    if (dup) throw new ConflictError("A blog post with the same slug and language already exists.");
    const now = new Date().toISOString();
    const row = {
      id: crypto.randomUUID(),
      slug,
      language: p.language,
      title: p.title,
      summary: p.summary ?? null,
      body: p.body,
      cover_image: p.cover_image ?? null,
      status: p.status,
      published_at: p.status === "published" ? now : null,
      seo_title: p.seo_title ?? null,
      meta_description: p.meta_description ?? null,
      created_at: now,
      updated_at: now,
    };
    this.blogs.set(row.id, row);
    this.addAudit(adminId, "blog_post:create", "blog_post", row.id, { new_status: row.status });
    return row;
  }
  async getBlogDetail(_t: string, blogId: string) {
    const row = this.blogs.get(blogId);
    if (!row) return null;
    return { ...row, audit_history: this.audits.filter((a) => a.target_id === blogId) };
  }
  async updateBlog(_t: string, blogId: string, adminId: string, p: BlogUpdateInput) {
    const row = this.blogs.get(blogId);
    if (!row) throw new NotFoundError("Blog post");
    const nextStatus = p.status ?? row.status;
    const next = {
      ...row,
      ...p,
      status: nextStatus,
      published_at: nextStatus === "published" && !row.published_at ? new Date().toISOString() : row.published_at,
      updated_at: new Date().toISOString(),
    };
    this.blogs.set(blogId, next);
    this.addAudit(adminId, `blog_post:status_${nextStatus}`, "blog_post", blogId, {
      previous_status: row.status,
      new_status: nextStatus,
    });
    return next;
  }
  async deleteBlog(_t: string, blogId: string, adminId: string) {
    if (!this.blogs.has(blogId)) throw new NotFoundError("Blog post");
    this.blogs.delete(blogId);
    this.addAudit(adminId, "blog_post:delete", "blog_post", blogId, {});
  }
}

describe("Phase 7.12 Complete Admin API Migration", () => {
  it("enforces 401 unauthenticated, 403 farmer, and 403 inactive super_admin across admin routes", async () => {
    const app = await buildApp({
      config: loadConfig({
        NODE_ENV: "test",
        SUPABASE_JWT_SECRET: JWT_SECRET,
        RATE_LIMIT_PER_MINUTE: "200",
      }),
      profileRepo: new MemProfileRepo(),
      adminRepo: new MemAdminRepo(),
    });
    const tokFarmer = await signJwt(FARMER_ID);
    const tokInactive = await signJwt(INACTIVE_ADMIN_ID);
    const id = crypto.randomUUID();

    const routes: Array<["GET" | "POST" | "PUT", string]> = [
      ["GET", "/api/v1/admin/me"],
      ["GET", "/api/v1/admin/overview"],
      ["GET", "/api/v1/admin/audit-logs"],
      ["GET", "/api/v1/admin/farmers"],
      ["GET", `/api/v1/admin/farmers/${id}`],
      ["GET", "/api/v1/admin/farms"],
      ["GET", `/api/v1/admin/farms/${id}`],
      ["GET", "/api/v1/admin/scans"],
      ["GET", `/api/v1/admin/scans/${id}`],
      ["POST", `/api/v1/admin/scans/${id}/review`],
      ["GET", "/api/v1/admin/diseases"],
      ["POST", "/api/v1/admin/diseases"],
      ["GET", `/api/v1/admin/diseases/${id}`],
      ["PUT", `/api/v1/admin/diseases/${id}`],
      ["GET", "/api/v1/admin/advisories"],
      ["POST", "/api/v1/admin/advisories"],
      ["GET", `/api/v1/admin/advisories/${id}`],
      ["PUT", `/api/v1/admin/advisories/${id}`],
      ["GET", "/api/v1/admin/blogs"],
      ["POST", "/api/v1/admin/blogs"],
      ["GET", `/api/v1/admin/blogs/${id}`],
      ["PUT", `/api/v1/admin/blogs/${id}`],
    ];

    for (const [method, url] of routes) {
      expect((await app.inject({ method, url })).statusCode).toBe(401);
      expect((await app.inject({ method, url, headers: { authorization: `Bearer ${tokFarmer}` } })).statusCode).toBe(403);
      expect((await app.inject({ method, url, headers: { authorization: `Bearer ${tokInactive}` } })).statusCode).toBe(403);
    }
  });

  it("returns 200 on read-only admin routes without writing audit logs, and handles 404/422/500 safely", async () => {
    const adminRepo = new MemAdminRepo();
    const app = await buildApp({
      config: loadConfig({ NODE_ENV: "test", SUPABASE_JWT_SECRET: JWT_SECRET }),
      profileRepo: new MemProfileRepo(),
      adminRepo,
    });
    const tokAdmin = await signJwt(ADMIN_ID);
    const auth = { authorization: `Bearer ${tokAdmin}` };

    expect((await app.inject({ method: "GET", url: "/api/v1/admin/me", headers: auth })).statusCode).toBe(200);
    expect((await app.inject({ method: "GET", url: "/api/v1/admin/me", headers: { authorization: "Bearer invalid.jwt.token" } })).statusCode).toBe(401);
    const tokMissing = await signJwt("00000000-0000-4000-8000-000000000000");
    expect((await app.inject({ method: "GET", url: "/api/v1/admin/me", headers: { authorization: `Bearer ${tokMissing}` } })).statusCode).toBe(404);
    expect((await app.inject({ method: "GET", url: "/api/v1/admin/overview", headers: auth })).statusCode).toBe(200);
    expect((await app.inject({ method: "GET", url: "/api/v1/admin/farmers", headers: auth })).statusCode).toBe(200);
    expect((await app.inject({ method: "GET", url: `/api/v1/admin/farmers/${FARMER_ID}`, headers: auth })).statusCode).toBe(200);
    expect((await app.inject({ method: "GET", url: "/api/v1/admin/farms", headers: auth })).statusCode).toBe(200);
    expect((await app.inject({ method: "GET", url: "/api/v1/admin/audit-logs", headers: auth })).statusCode).toBe(200);
    expect(adminRepo.audits).toHaveLength(0);

    // 404 & 422
    expect((await app.inject({ method: "GET", url: `/api/v1/admin/farmers/${crypto.randomUUID()}`, headers: auth })).statusCode).toBe(404);
    expect((await app.inject({ method: "GET", url: `/api/v1/admin/farms/${crypto.randomUUID()}`, headers: auth })).statusCode).toBe(404);
    expect((await app.inject({ method: "GET", url: "/api/v1/admin/farms/bad-uuid", headers: auth })).statusCode).toBe(422);
    expect((await app.inject({ method: "GET", url: "/api/v1/admin/scans?date_from=2026-07-01&date_to=2026-06-01", headers: auth })).statusCode).toBe(422);

    // DB failure returns safe 500
    adminRepo.failOverview = true;
    const dbFail = await app.inject({ method: "GET", url: "/api/v1/admin/overview", headers: auth });
    expect(dbFail.statusCode).toBe(500);
    expect(dbFail.json().error.message).toBe("An unexpected error occurred");
  });

  it("supports scan detail signed URLs, human review, conflict detection (409), and audit logging", async () => {
    const adminRepo = new MemAdminRepo();
    const scanId = crypto.randomUUID();
    adminRepo.scans.set(scanId, {
      id: scanId,
      owner_id: FARMER_ID,
      farm_id: crypto.randomUUID(),
      crop_id: null,
      predicted_issue: "Tomato_Early_Blight",
      confidence: 0.88,
      model_version: "gemini:gemini-2.5-flash",
      is_low_confidence: false,
      review_status: "pending_review",
      admin_notes: null,
      created_at: "2026-06-01T00:00:00.000Z",
      updated_at: "2026-06-01T00:00:00.000Z",
    });

    const app = await buildApp({
      config: loadConfig({ NODE_ENV: "test", SUPABASE_JWT_SECRET: JWT_SECRET }),
      profileRepo: new MemProfileRepo(),
      adminRepo,
    });
    const auth = { authorization: `Bearer ${await signJwt(ADMIN_ID)}` };

    expect((await app.inject({ method: "GET", url: "/api/v1/admin/scans", headers: auth })).json().total).toBe(1);
    const detail = await app.inject({ method: "GET", url: `/api/v1/admin/scans/${scanId}`, headers: auth });
    expect(detail.statusCode).toBe(200);
    expect(detail.json().image_signed_url).toContain(scanId);
    expect((await app.inject({ method: "GET", url: `/api/v1/admin/scans/${crypto.randomUUID()}`, headers: auth })).statusCode).toBe(404);

    // correct_classification without reviewed_classification -> 422
    expect((await app.inject({ method: "POST", url: `/api/v1/admin/scans/${scanId}/review`, headers: auth, payload: { action: "correct_classification" } })).statusCode).toBe(422);

    const revOk = await app.inject({
      method: "POST",
      url: `/api/v1/admin/scans/${scanId}/review`,
      headers: auth,
      payload: { action: "confirm_prediction", expected_review_status: "pending_review" },
    });
    expect(revOk.statusCode).toBe(200);
    expect(revOk.json().review_status).toBe("reviewed");
    expect(revOk.json().original_predicted_issue).toBe("Tomato_Early_Blight");
    expect(adminRepo.audits[0].action).toBe("scan_review:confirm_prediction");

    // Stale expected_review_status -> 409
    expect((await app.inject({ method: "POST", url: `/api/v1/admin/scans/${scanId}/review`, headers: auth, payload: { action: "confirm_prediction", expected_review_status: "pending_review" } })).statusCode).toBe(409);
  });

  it("enforces disease publishing rules (reviewed_by required) and records audit history", async () => {
    const adminRepo = new MemAdminRepo();
    const app = await buildApp({
      config: loadConfig({ NODE_ENV: "test", SUPABASE_JWT_SECRET: JWT_SECRET }),
      profileRepo: new MemProfileRepo(),
      adminRepo,
    });
    const auth = { authorization: `Bearer ${await signJwt(ADMIN_ID)}` };

    expect((await app.inject({ method: "POST", url: "/api/v1/admin/diseases", headers: auth, payload: { crop_name: "Tomato", disease_name: "Blight", symptoms: "Spots", is_published: true } })).statusCode).toBe(422);
    const created = await app.inject({
      method: "POST",
      url: "/api/v1/admin/diseases",
      headers: auth,
      payload: { crop_name: "Tomato", disease_name: "Blight", symptoms: "Spots", reviewed_by: "Dr. Rao", is_published: true },
    });
    expect(created.statusCode).toBe(201);
    const diseaseId = created.json().id as string;
    expect((await app.inject({ method: "GET", url: `/api/v1/admin/diseases/${diseaseId}`, headers: auth })).statusCode).toBe(200);
    expect((await app.inject({ method: "PUT", url: `/api/v1/admin/diseases/${diseaseId}`, headers: auth, payload: { prevention: "Crop rotation" } })).statusCode).toBe(200);
    expect((await app.inject({ method: "GET", url: `/api/v1/admin/diseases/${crypto.randomUUID()}`, headers: auth })).statusCode).toBe(404);
    expect(adminRepo.audits).toHaveLength(2);
  });

  it("enforces advisory draft -> under_review -> approved workflow and records audit history", async () => {
    const adminRepo = new MemAdminRepo();
    const app = await buildApp({
      config: loadConfig({ NODE_ENV: "test", SUPABASE_JWT_SECRET: JWT_SECRET }),
      profileRepo: new MemProfileRepo(),
      adminRepo,
    });
    const auth = { authorization: `Bearer ${await signJwt(ADMIN_ID)}` };

    const disRes = await app.inject({
      method: "POST",
      url: "/api/v1/admin/diseases",
      headers: auth,
      payload: { crop_name: "Tomato", disease_name: "Blight", symptoms: "Spots", reviewed_by: "Dr. Rao", is_published: true },
    });
    const diseaseId = disRes.json().id as string;

    expect((await app.inject({ method: "POST", url: "/api/v1/admin/advisories", headers: auth, payload: { disease_id: diseaseId, title: "T", content: "C", review_status: "approved" } })).statusCode).toBe(422);
    const advRes = await app.inject({
      method: "POST",
      url: "/api/v1/admin/advisories",
      headers: auth,
      payload: { disease_id: diseaseId, title: "Tomato Guide", content: "Remove leaves" },
    });
    expect(advRes.statusCode).toBe(201);
    const advId = advRes.json().id as string;

    expect((await app.inject({ method: "PUT", url: `/api/v1/admin/advisories/${advId}`, headers: auth, payload: { review_status: "approved" } })).statusCode).toBe(422);
    expect((await app.inject({ method: "PUT", url: `/api/v1/admin/advisories/${advId}`, headers: auth, payload: { review_status: "under_review" } })).statusCode).toBe(200);
    const approved = await app.inject({ method: "PUT", url: `/api/v1/admin/advisories/${advId}`, headers: auth, payload: { review_status: "approved" } });
    expect(approved.statusCode).toBe(200);
    expect(approved.json().is_visible_to_farmers).toBe(true);

    const detail = await app.inject({ method: "GET", url: `/api/v1/admin/advisories/${advId}`, headers: auth });
    expect(detail.statusCode).toBe(200);
    expect(detail.json().audit_history).toHaveLength(3);
  });

  it("enforces blog slug validation, duplicate slug conflict (409), publishing, and audit history", async () => {
    const adminRepo = new MemAdminRepo();
    const app = await buildApp({
      config: loadConfig({ NODE_ENV: "test", SUPABASE_JWT_SECRET: JWT_SECRET }),
      profileRepo: new MemProfileRepo(),
      adminRepo,
    });
    const auth = { authorization: `Bearer ${await signJwt(ADMIN_ID)}` };

    expect((await app.inject({ method: "POST", url: "/api/v1/admin/blogs", headers: auth, payload: { slug: "Bad Slug!", title: "T", body: "B" } })).statusCode).toBe(422);

    const blogRes = await app.inject({
      method: "POST",
      url: "/api/v1/admin/blogs",
      headers: auth,
      payload: { slug: "tomato-care", title: "Tomato Care", body: "Full guide", language: "en" },
    });
    expect(blogRes.statusCode).toBe(201);
    const blogId = blogRes.json().id as string;

    // Duplicate slug + language -> 409
    expect((await app.inject({ method: "POST", url: "/api/v1/admin/blogs", headers: auth, payload: { slug: "tomato-care", title: "Dup", body: "Dup", language: "en" } })).statusCode).toBe(409);

    const pub = await app.inject({
      method: "PUT",
      url: `/api/v1/admin/blogs/${blogId}`,
      headers: auth,
      payload: { status: "published" },
    });
    expect(pub.statusCode).toBe(200);
    expect(pub.json().published_at).toBeTruthy();

    const detail = await app.inject({ method: "GET", url: `/api/v1/admin/blogs/${blogId}`, headers: auth });
    expect(detail.statusCode).toBe(200);
    expect(detail.json().audit_history).toHaveLength(2);
    expect((await app.inject({ method: "GET", url: `/api/v1/admin/blogs/${crypto.randomUUID()}`, headers: auth })).statusCode).toBe(404);
  });

  it("handles all /api/v1/admin/me auth, token, profile lookup, and availability cases safely", async () => {
    const adminRepo = new MemAdminRepo();
    const baseCfg = loadConfig({ NODE_ENV: "test", SUPABASE_JWT_SECRET: JWT_SECRET });
    const app = await buildApp({
      config: baseCfg,
      profileRepo: new MemProfileRepo(),
      adminRepo,
    });

    // 1. Missing token -> 401
    expect((await app.inject({ method: "GET", url: "/api/v1/admin/me" })).statusCode).toBe(401);

    // 2. Malformed token -> 401
    expect(
      (
        await app.inject({
          method: "GET",
          url: "/api/v1/admin/me",
          headers: { authorization: "Bearer not-a-jwt" },
        })
      ).statusCode,
    ).toBe(401);

    // 3. Expired HS256 token -> 401
    const key = new TextEncoder().encode(JWT_SECRET);
    const past = Math.floor(Date.now() / 1000) - 600;
    const expiredJwt = await new SignJWT({ role: "authenticated" })
      .setProtectedHeader({ alg: "HS256" })
      .setSubject(ADMIN_ID)
      .setAudience("authenticated")
      .setIssuedAt(past - 60)
      .setExpirationTime(past)
      .sign(key);
    expect(
      (
        await app.inject({
          method: "GET",
          url: "/api/v1/admin/me",
          headers: { authorization: `Bearer ${expiredJwt}` },
        })
      ).statusCode,
    ).toBe(401);

    // 4. Wrong signature -> 401
    const wrongKey = new TextEncoder().encode("different-secret-key-at-least-32-chars");
    const badSigJwt = await new SignJWT({ role: "authenticated" })
      .setProtectedHeader({ alg: "HS256" })
      .setSubject(ADMIN_ID)
      .setAudience("authenticated")
      .setIssuedAt(Math.floor(Date.now() / 1000))
      .setExpirationTime(Math.floor(Date.now() / 1000) + 3600)
      .sign(wrongKey);
    expect(
      (
        await app.inject({
          method: "GET",
          url: "/api/v1/admin/me",
          headers: { authorization: `Bearer ${badSigJwt}` },
        })
      ).statusCode,
    ).toBe(401);

    // 5. Ordinary farmer -> 403
    expect(
      (
        await app.inject({
          method: "GET",
          url: "/api/v1/admin/me",
          headers: { authorization: `Bearer ${await signJwt(FARMER_ID)}` },
        })
      ).statusCode,
    ).toBe(403);

    // 6. Inactive Super Admin -> 403
    expect(
      (
        await app.inject({
          method: "GET",
          url: "/api/v1/admin/me",
          headers: { authorization: `Bearer ${await signJwt(INACTIVE_ADMIN_ID)}` },
        })
      ).statusCode,
    ).toBe(403);

    // 7. Missing profile -> 404
    expect(
      (
        await app.inject({
          method: "GET",
          url: "/api/v1/admin/me",
          headers: { authorization: `Bearer ${await signJwt("00000000-0000-4000-8000-000000000000")}` },
        })
      ).statusCode,
    ).toBe(404);

    // 8. Active Super Admin -> 200
    const okRes = await app.inject({
      method: "GET",
      url: "/api/v1/admin/me",
      headers: { authorization: `Bearer ${await signJwt(ADMIN_ID)}` },
    });
    expect(okRes.statusCode).toBe(200);
    expect(okRes.json().role).toBe("super_admin");
    expect(okRes.json().is_active).toBe(true);

    // 9. Profile lookup DB error -> safe 500 without secret leakage
    const failingProfileRepo: ProfileRepository = {
      async getById() {
        throw new AppError(500, "PROFILE_LOOKUP_FAILED", "Profile lookup failed (42501)");
      },
      async update() {
        throw new Error("unused");
      },
    };
    const errApp = await buildApp({ config: baseCfg, profileRepo: failingProfileRepo, adminRepo });
    const errRes = await errApp.inject({
      method: "GET",
      url: "/api/v1/admin/me",
      headers: { authorization: `Bearer ${await signJwt(ADMIN_ID)}` },
    });
    expect(errRes.statusCode).toBe(500);
    expect(errRes.json().error.code).toBe("PROFILE_LOOKUP_FAILED");
    expect(JSON.stringify(errRes.json())).not.toContain(JWT_SECRET);

    // 10. Supabase service unavailable -> 503
    const unavailRepo: ProfileRepository = {
      async getById() {
        throw new ServiceUnavailableError("SUPABASE_UNAVAILABLE", "Database temporarily unavailable");
      },
      async update() {
        throw new Error("unused");
      },
    };
    const unavailApp = await buildApp({ config: baseCfg, profileRepo: unavailRepo, adminRepo });
    expect(
      (
        await unavailApp.inject({
          method: "GET",
          url: "/api/v1/admin/me",
          headers: { authorization: `Bearer ${await signJwt(ADMIN_ID)}` },
        })
      ).statusCode,
    ).toBe(503);

    // 11. Asymmetric token when SUPABASE_URL/ANON_KEY missing -> 503 AUTH_NOT_CONFIGURED
    const fakeEs256Header = Buffer.from(JSON.stringify({ alg: "ES256", typ: "JWT" })).toString("base64url");
    const fakePayload = Buffer.from(JSON.stringify({ sub: ADMIN_ID })).toString("base64url");
    const es256Res = await app.inject({
      method: "GET",
      url: "/api/v1/admin/me",
      headers: { authorization: `Bearer ${fakeEs256Header}.${fakePayload}.sig` },
    });
    expect(es256Res.statusCode).toBe(503);
    expect(es256Res.json().error.code).toBe("AUTH_NOT_CONFIGURED");
  });

  it("enforces farmer 403 restrictions and safe 42501 DB error handling across dashboard endpoints", async () => {
    const adminRepo = new MemAdminRepo();
    const app = await buildApp({
      config: loadConfig({ NODE_ENV: "test", SUPABASE_JWT_SECRET: JWT_SECRET }),
      profileRepo: new MemProfileRepo(),
      adminRepo,
    });
    const adminAuth = { authorization: `Bearer ${await signJwt(ADMIN_ID)}` };
    const farmerAuth = { authorization: `Bearer ${await signJwt(FARMER_ID)}` };

    for (const path of [
      "/api/v1/admin/overview",
      "/api/v1/admin/audit-logs",
      "/api/v1/admin/farmers",
      "/api/v1/admin/farms",
      "/api/v1/admin/scans",
    ]) {
      expect((await app.inject({ method: "GET", url: path, headers: farmerAuth })).statusCode).toBe(403);
      expect((await app.inject({ method: "GET", url: path, headers: adminAuth })).statusCode).toBe(200);
    }

    const permDeniedRepo: AdminRepository = {
      ...adminRepo,
      async listFarms() {
        throw new AppError(500, "ADMIN_DB_ERROR", "Admin select on farms failed (42501)");
      },
      async getOverview() {
        return adminRepo.getOverview("");
      },
      async updateAdminSelf(_t, id, p) {
        return adminRepo.updateAdminSelf(_t, id, p);
      },
      async listAuditLogs() {
        return adminRepo.listAuditLogs("", 20);
      },
      async listFarmers(_t, f) {
        return adminRepo.listFarmers(_t, f);
      },
      async getFarmerDetail() {
        return null;
      },
      async updateFarmer(_t, id, a, p) {
        return adminRepo.updateFarmer(_t, id, a, p);
      },
      async getFarmDetail() {
        return null;
      },
      async listPlots(_t, f) {
        return adminRepo.listPlots(_t, f);
      },
      async listCrops(_t, f) {
        return adminRepo.listCrops(_t, f);
      },
      async getAnalytics(_t, f) {
        return adminRepo.getAnalytics(_t, f);
      },
      async getAiMonitoring() {
        return adminRepo.getAiMonitoring();
      },
      async getLifecycleAnalytics() {
        return adminRepo.getLifecycleAnalytics();
      },
      async recordExportAudit() {
        return;
      },
      async listScans(_t, f) {
        return adminRepo.listScans(_t, f);
      },
      async getScanDetail() {
        return null;
      },
      async reviewScan() {
        return {};
      },
      async listDiseases(_t, f) {
        return adminRepo.listDiseases(_t, f);
      },
      async createDisease() {
        return {};
      },
      async getDiseaseDetail() {
        return null;
      },
      async updateDisease() {
        return {};
      },
      async deleteDisease() {
        return;
      },
      async listAdvisories(_t, f) {
        return adminRepo.listAdvisories(_t, f);
      },
      async createAdvisory() {
        return {};
      },
      async getAdvisoryDetail() {
        return null;
      },
      async updateAdvisory() {
        return {};
      },
      async deleteAdvisory() {
        return;
      },
      async listBlogs(_t, f) {
        return adminRepo.listBlogs(_t, f);
      },
      async createBlog() {
        return {};
      },
      async getBlogDetail() {
        return null;
      },
      async updateBlog() {
        return {};
      },
      async deleteBlog() {
        return;
      },
    };
    const errApp = await buildApp({
      config: loadConfig({ NODE_ENV: "test", SUPABASE_JWT_SECRET: JWT_SECRET }),
      profileRepo: new MemProfileRepo(),
      adminRepo: permDeniedRepo,
    });
    const farmsErr = await errApp.inject({
      method: "GET",
      url: "/api/v1/admin/farms?limit=20&offset=0",
      headers: adminAuth,
    });
    expect(farmsErr.statusCode).toBe(500);
    expect(farmsErr.json().error.code).toBe("ADMIN_DB_ERROR");
    expect(farmsErr.json().error.message).toContain("42501");
  });

  it("supports Phase 9 plots, crops, analytics, farmer updates, self profile update, deletes, and CSV exports", async () => {
    const adminRepo = new MemAdminRepo();
    const app = await buildApp({
      config: loadConfig({ NODE_ENV: "test", SUPABASE_JWT_SECRET: JWT_SECRET }),
      profileRepo: new MemProfileRepo(),
      adminRepo,
    });
    const adminAuth = { authorization: `Bearer ${await signJwt(ADMIN_ID)}` };
    const farmerAuth = { authorization: `Bearer ${await signJwt(FARMER_ID)}` };

    // Farmer forbidden on new endpoints
    expect((await app.inject({ method: "GET", url: "/api/v1/admin/plots", headers: farmerAuth })).statusCode).toBe(403);
    expect((await app.inject({ method: "GET", url: "/api/v1/admin/crops", headers: farmerAuth })).statusCode).toBe(403);
    expect((await app.inject({ method: "GET", url: "/api/v1/admin/analytics", headers: farmerAuth })).statusCode).toBe(403);
    expect((await app.inject({ method: "GET", url: "/api/v1/admin/exports/farmers.csv", headers: farmerAuth })).statusCode).toBe(403);

    // Plots & Crops
    const plotsRes = await app.inject({ method: "GET", url: "/api/v1/admin/plots", headers: adminAuth });
    expect(plotsRes.statusCode).toBe(200);
    expect(plotsRes.json().items[0].name).toBe("North Plot");

    const cropsRes = await app.inject({ method: "GET", url: "/api/v1/admin/crops?status=active", headers: adminAuth });
    expect(cropsRes.statusCode).toBe(200);
    expect(cropsRes.json().items[0].crop_name).toBe("Tomato");

    // Analytics & date range validation
    expect((await app.inject({ method: "GET", url: "/api/v1/admin/analytics?date_from=2026-07-02&date_to=2026-07-01", headers: adminAuth })).statusCode).toBe(422);
    const analyticsRes = await app.inject({ method: "GET", url: "/api/v1/admin/analytics?date_from=2026-06-01&date_to=2026-06-30", headers: adminAuth });
    expect(analyticsRes.statusCode).toBe(200);
    expect(analyticsRes.json().summary.new_farmers).toBe(1);

    // Farmer suspend & reactivate + role rejection
    expect((await app.inject({ method: "PATCH", url: `/api/v1/admin/farmers/${FARMER_ID}`, headers: adminAuth, payload: { role: "super_admin" } })).statusCode).toBe(422);
    const suspendRes = await app.inject({ method: "PATCH", url: `/api/v1/admin/farmers/${FARMER_ID}`, headers: adminAuth, payload: { is_active: false } });
    expect(suspendRes.statusCode).toBe(200);
    expect(suspendRes.json().is_active).toBe(false);
    expect(adminRepo.audits[0].action).toBe("farmer:deactivate");

    // Self profile update
    const selfRes = await app.inject({ method: "PATCH", url: "/api/v1/admin/me", headers: adminAuth, payload: { full_name: "Lead Agronomist" } });
    expect(selfRes.statusCode).toBe(200);
    expect(selfRes.json().full_name).toBe("Lead Agronomist");

    // CSV exports
    const csvRes = await app.inject({ method: "GET", url: "/api/v1/admin/exports/farmers.csv", headers: adminAuth });
    expect(csvRes.statusCode).toBe(200);
    expect(csvRes.headers["content-type"]).toContain("text/csv");
    expect(csvRes.body).toContain("full_name");
    expect(csvRes.body).toContain("Farmer User");

    // Delete disease / advisory / blog
    const dCreated = await app.inject({ method: "POST", url: "/api/v1/admin/diseases", headers: adminAuth, payload: { crop_name: "Tomato", disease_name: "Wilt", symptoms: "Wilting" } });
    const dId = dCreated.json().id;
    expect((await app.inject({ method: "DELETE", url: `/api/v1/admin/diseases/${dId}`, headers: adminAuth })).statusCode).toBe(204);

    const bCreated = await app.inject({ method: "POST", url: "/api/v1/admin/blogs", headers: adminAuth, payload: { slug: "delete-me", language: "en", title: "Delete Me", body: "Body" } });
    const bId = bCreated.json().id;
    expect((await app.inject({ method: "DELETE", url: `/api/v1/admin/blogs/${bId}`, headers: adminAuth })).statusCode).toBe(204);

    // Audit log filtering
    const filteredLogs = await app.inject({ method: "GET", url: "/api/v1/admin/audit-logs?action=farmer:deactivate", headers: adminAuth });
    expect(filteredLogs.statusCode).toBe(200);
    expect(filteredLogs.json().length).toBe(1);
  });
});
