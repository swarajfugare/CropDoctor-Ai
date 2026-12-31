import { FastifyInstance } from "fastify";
import { z } from "zod";
import { NodeApiConfig } from "../config/env.js";
import { AuthenticatedUser, ensureSuperAdmin } from "../middleware/auth.js";
import { AdminRepository } from "../repositories/adminRepo.js";
import { ProfileRepository } from "../repositories/profileRepo.js";
import { GeminiCropAdapter } from "../services/geminiAdapter.js";
import {
  adminFarmerUpdateSchema,
  adminSelfUpdateSchema,
  advisoryCreateSchema,
  advisoryStatusEnum,
  advisoryUpdateSchema,
  announcementCreateSchema,
  announcementUpdateSchema,
  blogCreateSchema,
  blogStatusEnum,
  blogUpdateSchema,
  contactMessageUpdateSchema,
  contactStatusEnum,
  diseaseCreateSchema,
  diseaseUpdateSchema,
  isoDateSchema,
  languageCodeEnum,
  scanReviewSchema,
  uuidSchema,
} from "../schemas/api.js";
import { NotFoundError, ValidationError } from "../utils/errors.js";
import {
  MAX_APK_UPLOAD_BYTES,
  readAppReleaseMetadata,
  saveUploadedApk,
} from "../utils/appReleaseStorage.js";

function escapeCsvCell(value: unknown): string {
  if (value === null || value === undefined) return "";
  let str = String(value);
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function buildCsv(headers: string[], rows: Array<Record<string, unknown>>): string {
  const lines = [headers.join(",")];
  for (const row of rows) {
    lines.push(headers.map((h) => escapeCsvCell(row[h])).join(","));
  }
  return `${lines.join("\r\n")}\r\n`;
}

const paginationSchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(20),
  offset: z.coerce.number().int().min(0).default(0),
});

export function registerAdminRoutes(
  app: FastifyInstance,
  authenticate: (authHeader: string | undefined) => Promise<AuthenticatedUser>,
  profileRepo: ProfileRepository,
  adminRepo: AdminRepository,
  geminiAdapter?: GeminiCropAdapter,
  cfg?: NodeApiConfig,
): void {
  async function requireSuperAdmin(
    authHeader: string | undefined,
    log?: { info: (obj: Record<string, unknown>, msg: string) => void; error: (obj: Record<string, unknown>, msg: string) => void },
  ) {
    log?.info({ has_bearer_token: Boolean(authHeader) }, "admin_auth_request_received");
    const user = await authenticate(authHeader);
    log?.info({ user_id: user.userId, jwt_verified: true }, "admin_jwt_verified");

    let profile;
    try {
      profile = await profileRepo.getById(user.userId, user.accessToken);
    } catch (err) {
      log?.error(
        {
          user_id: user.userId,
          err_name: err instanceof Error ? err.name : "UnknownError",
          err_message: err instanceof Error ? err.message : String(err),
        },
        "admin_profile_lookup_failed",
      );
      throw err;
    }

    if (!profile) {
      log?.info({ user_id: user.userId, profile_found: false, status: 404 }, "admin_profile_missing");
      throw new NotFoundError("Profile");
    }

    ensureSuperAdmin(profile.role, profile.is_active);
    log?.info(
      {
        user_id: user.userId,
        profile_found: true,
        role: profile.role,
        is_active: profile.is_active,
        authorized: true,
        status: 200,
      },
      "admin_authorized",
    );
    return { user, profile };
  }

  // --- General Admin ---
  app.get("/api/v1/admin/me", async (request) => {
    const { user, profile } = await requireSuperAdmin(request.headers.authorization, request.log);
    return {
      user_id: user.userId,
      email: user.email,
      full_name: profile.full_name,
      phone: profile.phone,
      preferred_language: profile.preferred_language,
      district: profile.district,
      state: profile.state,
      role: profile.role,
      is_active: profile.is_active,
    };
  });

  app.patch("/api/v1/admin/me", async (request) => {
    const { user } = await requireSuperAdmin(request.headers.authorization);
    const parsed = adminSelfUpdateSchema.safeParse(request.body);
    if (!parsed.success) {
      throw new ValidationError("Request validation failed", parsed.error.flatten());
    }
    return adminRepo.updateAdminSelf(user.accessToken, user.userId, parsed.data);
  });

  app.get("/api/v1/admin/overview", async (request) => {
    const { user } = await requireSuperAdmin(request.headers.authorization);
    return adminRepo.getOverview(user.accessToken);
  });

  app.get("/api/v1/admin/analytics", async (request) => {
    const { user } = await requireSuperAdmin(request.headers.authorization);
    const parsed = z
      .object({
        date_from: isoDateSchema.optional(),
        date_to: isoDateSchema.optional(),
      })
      .safeParse(request.query);
    if (!parsed.success) throw new ValidationError("Invalid query", parsed.error.flatten());
    if (
      parsed.data.date_from &&
      parsed.data.date_to &&
      parsed.data.date_from > parsed.data.date_to
    ) {
      throw new ValidationError("date_from must not be after date_to");
    }
    return adminRepo.getAnalytics(user.accessToken, parsed.data);
  });

  app.get("/api/v1/admin/ai-diagnostics", async (request) => {
    await requireSuperAdmin(request.headers.authorization, request.log);
    if (!geminiAdapter) {
      return {
        configured: false,
        model: null,
        timeout_ms: null,
        reachable: false,
        status_code: null,
        error_code: "GEMINI_NOT_CONFIGURED",
        latency_ms: null,
      };
    }
    return geminiAdapter.diagnose();
  });

  app.get("/api/v1/admin/ai-monitoring", async (request) => {
    const { user } = await requireSuperAdmin(request.headers.authorization);
    const [stats, provider] = await Promise.all([
      adminRepo.getAiMonitoring(user.accessToken),
      geminiAdapter
        ? geminiAdapter.diagnose()
        : Promise.resolve({
            configured: false,
            model: null,
            timeout_ms: null,
            reachable: false,
            status_code: null,
            error_code: "GEMINI_NOT_CONFIGURED",
            latency_ms: null,
          }),
    ]);
    return { ...stats, provider };
  });

  app.get("/api/v1/admin/lifecycle-analytics", async (request) => {
    const { user } = await requireSuperAdmin(request.headers.authorization);
    return adminRepo.getLifecycleAnalytics(user.accessToken);
  });

  app.get<{ Querystring: { limit?: string; action?: string; target_type?: string } }>(
    "/api/v1/admin/audit-logs",
    async (request) => {
      const { user } = await requireSuperAdmin(request.headers.authorization);
      const parsed = z
        .object({
          limit: z.coerce.number().int().min(1).max(200).default(50),
          action: z.string().trim().max(120).optional(),
          target_type: z.string().trim().max(80).optional(),
        })
        .safeParse(request.query);
      if (!parsed.success) throw new ValidationError("Invalid query", parsed.error.flatten());
      return adminRepo.listAuditLogs(user.accessToken, parsed.data.limit, {
        action: parsed.data.action || undefined,
        target_type: parsed.data.target_type || undefined,
      });
    },
  );

  app.get("/api/v1/admin/farmers", async (request) => {
    const { user } = await requireSuperAdmin(request.headers.authorization);
    const parsed = paginationSchema
      .extend({
        q: z.string().max(120).optional(),
        is_active: z.enum(["true", "false"]).optional(),
      })
      .safeParse(request.query);
    if (!parsed.success) throw new ValidationError("Invalid query", parsed.error.flatten());
    return adminRepo.listFarmers(user.accessToken, {
      q: parsed.data.q,
      is_active:
        parsed.data.is_active !== undefined ? parsed.data.is_active === "true" : undefined,
      limit: parsed.data.limit,
      offset: parsed.data.offset,
    });
  });

  app.get<{ Params: { farmer_id: string } }>(
    "/api/v1/admin/farmers/:farmer_id",
    async (request) => {
      const { user } = await requireSuperAdmin(request.headers.authorization);
      const idOk = uuidSchema.safeParse(request.params.farmer_id);
      if (!idOk.success) throw new ValidationError("Invalid farmer_id UUID");
      const detail = await adminRepo.getFarmerDetail(user.accessToken, idOk.data);
      if (!detail) throw new NotFoundError("Farmer");
      return detail;
    },
  );

  app.patch<{ Params: { farmer_id: string } }>(
    "/api/v1/admin/farmers/:farmer_id",
    async (request) => {
      const { user } = await requireSuperAdmin(request.headers.authorization);
      const idOk = uuidSchema.safeParse(request.params.farmer_id);
      if (!idOk.success) throw new ValidationError("Invalid farmer_id UUID");
      const parsed = adminFarmerUpdateSchema.safeParse(request.body);
      if (!parsed.success) {
        throw new ValidationError("Request validation failed", parsed.error.flatten());
      }
      return adminRepo.updateFarmer(user.accessToken, idOk.data, user.userId, parsed.data);
    },
  );

  app.get("/api/v1/admin/farms", async (request) => {
    const { user } = await requireSuperAdmin(request.headers.authorization);
    const parsed = paginationSchema
      .extend({ q: z.string().max(120).optional() })
      .safeParse(request.query);
    if (!parsed.success) throw new ValidationError("Invalid query", parsed.error.flatten());
    return adminRepo.listFarms(user.accessToken, parsed.data);
  });

  app.get<{ Params: { farm_id: string } }>("/api/v1/admin/farms/:farm_id", async (request) => {
    const { user } = await requireSuperAdmin(request.headers.authorization);
    const idOk = uuidSchema.safeParse(request.params.farm_id);
    if (!idOk.success) throw new ValidationError("Invalid farm_id UUID");
    const detail = await adminRepo.getFarmDetail(user.accessToken, idOk.data);
    if (!detail) throw new NotFoundError("Farm");
    return detail;
  });

  app.get("/api/v1/admin/plots", async (request) => {
    const { user } = await requireSuperAdmin(request.headers.authorization);
    const parsed = paginationSchema
      .extend({
        q: z.string().max(120).optional(),
        farm_id: uuidSchema.optional(),
        soil_type: z.string().max(80).optional(),
        irrigation_type: z.string().max(80).optional(),
      })
      .safeParse(request.query);
    if (!parsed.success) throw new ValidationError("Invalid query", parsed.error.flatten());
    return adminRepo.listPlots(user.accessToken, parsed.data);
  });

  app.get("/api/v1/admin/crops", async (request) => {
    const { user } = await requireSuperAdmin(request.headers.authorization);
    const parsed = paginationSchema
      .extend({
        q: z.string().max(120).optional(),
        status: z.enum(["planned", "active", "harvested", "archived"]).optional(),
        plot_id: uuidSchema.optional(),
      })
      .safeParse(request.query);
    if (!parsed.success) throw new ValidationError("Invalid query", parsed.error.flatten());
    return adminRepo.listCrops(user.accessToken, parsed.data);
  });

  // --- Scan Review & Disease Knowledge ---
  app.get("/api/v1/admin/scans", async (request) => {
    const { user } = await requireSuperAdmin(request.headers.authorization);
    const parsed = paginationSchema
      .extend({
        review_status: z.string().max(40).optional(),
        crop_name: z.string().max(120).optional(),
        predicted_issue: z.string().max(160).optional(),
        q: z.string().max(120).optional(),
        date_from: isoDateSchema.optional(),
        date_to: isoDateSchema.optional(),
      })
      .safeParse(request.query);
    if (!parsed.success) throw new ValidationError("Invalid query", parsed.error.flatten());
    if (
      parsed.data.date_from &&
      parsed.data.date_to &&
      parsed.data.date_from > parsed.data.date_to
    ) {
      throw new ValidationError("date_from must not be after date_to");
    }
    return adminRepo.listScans(user.accessToken, parsed.data);
  });

  app.get<{ Params: { scan_id: string } }>("/api/v1/admin/scans/:scan_id", async (request) => {
    const { user } = await requireSuperAdmin(request.headers.authorization);
    const idOk = uuidSchema.safeParse(request.params.scan_id);
    if (!idOk.success) throw new ValidationError("Invalid scan_id UUID");
    const detail = await adminRepo.getScanDetail(user.accessToken, idOk.data);
    if (!detail) throw new NotFoundError("Scan report");
    return detail;
  });

  app.post<{ Params: { scan_id: string } }>(
    "/api/v1/admin/scans/:scan_id/review",
    async (request) => {
      const { user } = await requireSuperAdmin(request.headers.authorization);
      const idOk = uuidSchema.safeParse(request.params.scan_id);
      if (!idOk.success) throw new ValidationError("Invalid scan_id UUID");
      const parsed = scanReviewSchema.safeParse(request.body);
      if (!parsed.success) {
        throw new ValidationError("Request validation failed", parsed.error.flatten());
      }
      return adminRepo.reviewScan(user.accessToken, idOk.data, user.userId, parsed.data);
    },
  );

  app.get("/api/v1/admin/diseases", async (request) => {
    const { user } = await requireSuperAdmin(request.headers.authorization);
    const parsed = paginationSchema
      .extend({
        language: languageCodeEnum.optional(),
        is_published: z.enum(["true", "false"]).optional(),
        crop_name: z.string().max(120).optional(),
        q: z.string().max(120).optional(),
      })
      .safeParse(request.query);
    if (!parsed.success) throw new ValidationError("Invalid query", parsed.error.flatten());
    return adminRepo.listDiseases(user.accessToken, {
      ...parsed.data,
      is_published:
        parsed.data.is_published !== undefined ? parsed.data.is_published === "true" : undefined,
    });
  });

  app.post("/api/v1/admin/diseases", async (request, reply) => {
    const { user } = await requireSuperAdmin(request.headers.authorization);
    const parsed = diseaseCreateSchema.safeParse(request.body);
    if (!parsed.success) {
      throw new ValidationError("Request validation failed", parsed.error.flatten());
    }
    const created = await adminRepo.createDisease(user.accessToken, user.userId, parsed.data);
    return reply.code(201).send(created);
  });

  app.get<{ Params: { disease_id: string } }>(
    "/api/v1/admin/diseases/:disease_id",
    async (request) => {
      const { user } = await requireSuperAdmin(request.headers.authorization);
      const idOk = uuidSchema.safeParse(request.params.disease_id);
      if (!idOk.success) throw new ValidationError("Invalid disease_id UUID");
      const detail = await adminRepo.getDiseaseDetail(user.accessToken, idOk.data);
      if (!detail) throw new NotFoundError("Disease knowledge entry");
      return detail;
    },
  );

  app.put<{ Params: { disease_id: string } }>(
    "/api/v1/admin/diseases/:disease_id",
    async (request) => {
      const { user } = await requireSuperAdmin(request.headers.authorization);
      const idOk = uuidSchema.safeParse(request.params.disease_id);
      if (!idOk.success) throw new ValidationError("Invalid disease_id UUID");
      const parsed = diseaseUpdateSchema.safeParse(request.body);
      if (!parsed.success) {
        throw new ValidationError("Request validation failed", parsed.error.flatten());
      }
      return adminRepo.updateDisease(user.accessToken, idOk.data, user.userId, parsed.data);
    },
  );

  app.delete<{ Params: { disease_id: string } }>(
    "/api/v1/admin/diseases/:disease_id",
    async (request, reply) => {
      const { user } = await requireSuperAdmin(request.headers.authorization);
      const idOk = uuidSchema.safeParse(request.params.disease_id);
      if (!idOk.success) throw new ValidationError("Invalid disease_id UUID");
      await adminRepo.deleteDisease(user.accessToken, idOk.data, user.userId);
      return reply.code(204).send();
    },
  );

  // --- Advisories ---
  app.get("/api/v1/admin/advisories", async (request) => {
    const { user } = await requireSuperAdmin(request.headers.authorization);
    const parsed = paginationSchema
      .extend({
        language: languageCodeEnum.optional(),
        review_status: advisoryStatusEnum.optional(),
        disease_id: uuidSchema.optional(),
        crop_name: z.string().max(120).optional(),
        q: z.string().max(120).optional(),
      })
      .safeParse(request.query);
    if (!parsed.success) throw new ValidationError("Invalid query", parsed.error.flatten());
    return adminRepo.listAdvisories(user.accessToken, parsed.data);
  });

  app.post("/api/v1/admin/advisories", async (request, reply) => {
    const { user } = await requireSuperAdmin(request.headers.authorization);
    const parsed = advisoryCreateSchema.safeParse(request.body);
    if (!parsed.success) {
      throw new ValidationError("Request validation failed", parsed.error.flatten());
    }
    const created = await adminRepo.createAdvisory(user.accessToken, user.userId, parsed.data);
    return reply.code(201).send(created);
  });

  app.get<{ Params: { advisory_id: string } }>(
    "/api/v1/admin/advisories/:advisory_id",
    async (request) => {
      const { user } = await requireSuperAdmin(request.headers.authorization);
      const idOk = uuidSchema.safeParse(request.params.advisory_id);
      if (!idOk.success) throw new ValidationError("Invalid advisory_id UUID");
      const detail = await adminRepo.getAdvisoryDetail(user.accessToken, idOk.data);
      if (!detail) throw new NotFoundError("Advisory");
      return detail;
    },
  );

  app.put<{ Params: { advisory_id: string } }>(
    "/api/v1/admin/advisories/:advisory_id",
    async (request) => {
      const { user } = await requireSuperAdmin(request.headers.authorization);
      const idOk = uuidSchema.safeParse(request.params.advisory_id);
      if (!idOk.success) throw new ValidationError("Invalid advisory_id UUID");
      const parsed = advisoryUpdateSchema.safeParse(request.body);
      if (!parsed.success) {
        throw new ValidationError("Request validation failed", parsed.error.flatten());
      }
      return adminRepo.updateAdvisory(user.accessToken, idOk.data, user.userId, parsed.data);
    },
  );

  app.delete<{ Params: { advisory_id: string } }>(
    "/api/v1/admin/advisories/:advisory_id",
    async (request, reply) => {
      const { user } = await requireSuperAdmin(request.headers.authorization);
      const idOk = uuidSchema.safeParse(request.params.advisory_id);
      if (!idOk.success) throw new ValidationError("Invalid advisory_id UUID");
      await adminRepo.deleteAdvisory(user.accessToken, idOk.data, user.userId);
      return reply.code(204).send();
    },
  );

  // --- Blogs ---
  app.get("/api/v1/admin/blogs", async (request) => {
    const { user } = await requireSuperAdmin(request.headers.authorization);
    const parsed = paginationSchema
      .extend({
        language: languageCodeEnum.optional(),
        status: blogStatusEnum.optional(),
        q: z.string().max(120).optional(),
      })
      .safeParse(request.query);
    if (!parsed.success) throw new ValidationError("Invalid query", parsed.error.flatten());
    return adminRepo.listBlogs(user.accessToken, parsed.data);
  });

  app.post("/api/v1/admin/blogs", async (request, reply) => {
    const { user } = await requireSuperAdmin(request.headers.authorization);
    const parsed = blogCreateSchema.safeParse(request.body);
    if (!parsed.success) {
      throw new ValidationError("Request validation failed", parsed.error.flatten());
    }
    const created = await adminRepo.createBlog(user.accessToken, user.userId, parsed.data);
    return reply.code(201).send(created);
  });

  app.get<{ Params: { blog_id: string } }>("/api/v1/admin/blogs/:blog_id", async (request) => {
    const { user } = await requireSuperAdmin(request.headers.authorization);
    const idOk = uuidSchema.safeParse(request.params.blog_id);
    if (!idOk.success) throw new ValidationError("Invalid blog_id UUID");
    const detail = await adminRepo.getBlogDetail(user.accessToken, idOk.data);
    if (!detail) throw new NotFoundError("Blog post");
    return detail;
  });

  app.put<{ Params: { blog_id: string } }>("/api/v1/admin/blogs/:blog_id", async (request) => {
    const { user } = await requireSuperAdmin(request.headers.authorization);
    const idOk = uuidSchema.safeParse(request.params.blog_id);
    if (!idOk.success) throw new ValidationError("Invalid blog_id UUID");
    const parsed = blogUpdateSchema.safeParse(request.body);
    if (!parsed.success) {
      throw new ValidationError("Request validation failed", parsed.error.flatten());
    }
    return adminRepo.updateBlog(user.accessToken, idOk.data, user.userId, parsed.data);
  });

  app.delete<{ Params: { blog_id: string } }>(
    "/api/v1/admin/blogs/:blog_id",
    async (request, reply) => {
      const { user } = await requireSuperAdmin(request.headers.authorization);
      const idOk = uuidSchema.safeParse(request.params.blog_id);
      if (!idOk.success) throw new ValidationError("Invalid blog_id UUID");
      await adminRepo.deleteBlog(user.accessToken, idOk.data, user.userId);
      return reply.code(204).send();
    },
  );

  // --- Contact Messages Management ---
  app.get("/api/v1/admin/contact-messages", async (request) => {
    const { user } = await requireSuperAdmin(request.headers.authorization);
    const q = z
      .object({
        status: contactStatusEnum.optional(),
        is_read: z.enum(["true", "false"]).optional(),
        date_from: z.string().max(40).optional(),
        date_to: z.string().max(40).optional(),
        q: z.string().max(120).optional(),
        limit: z.coerce.number().int().min(1).max(200).default(25),
        offset: z.coerce.number().int().min(0).default(0),
      })
      .safeParse(request.query);
    if (!q.success) throw new ValidationError("Invalid query parameters", q.error.flatten());
    if (!adminRepo.listContactMessages) {
      return { total: 0, limit: q.data.limit, offset: q.data.offset, items: [] };
    }
    return adminRepo.listContactMessages(user.accessToken, {
      status: q.data.status,
      is_read: q.data.is_read === undefined ? undefined : q.data.is_read === "true",
      date_from: q.data.date_from,
      date_to: q.data.date_to,
      q: q.data.q,
      limit: q.data.limit,
      offset: q.data.offset,
    });
  });

  app.get<{ Params: { message_id: string } }>(
    "/api/v1/admin/contact-messages/:message_id",
    async (request) => {
      const { user } = await requireSuperAdmin(request.headers.authorization);
      const idOk = uuidSchema.safeParse(request.params.message_id);
      if (!idOk.success) throw new ValidationError("Invalid message_id UUID");
      if (!adminRepo.getContactMessageDetail) throw new NotFoundError("Contact message");
      const item = await adminRepo.getContactMessageDetail(user.accessToken, idOk.data);
      if (!item) throw new NotFoundError("Contact message");
      return item;
    },
  );

  app.patch<{ Params: { message_id: string } }>(
    "/api/v1/admin/contact-messages/:message_id",
    async (request) => {
      const { user } = await requireSuperAdmin(request.headers.authorization);
      const idOk = uuidSchema.safeParse(request.params.message_id);
      if (!idOk.success) throw new ValidationError("Invalid message_id UUID");
      const parsed = contactMessageUpdateSchema.safeParse(request.body);
      if (!parsed.success) throw new ValidationError("Request validation failed", parsed.error.flatten());
      if (!adminRepo.updateContactMessage) throw new NotFoundError("Contact message");
      return adminRepo.updateContactMessage(user.accessToken, idOk.data, user.userId, parsed.data);
    },
  );

  app.delete<{ Params: { message_id: string } }>(
    "/api/v1/admin/contact-messages/:message_id",
    async (request, reply) => {
      const { user } = await requireSuperAdmin(request.headers.authorization);
      const idOk = uuidSchema.safeParse(request.params.message_id);
      if (!idOk.success) throw new ValidationError("Invalid message_id UUID");
      if (!adminRepo.deleteContactMessage) throw new NotFoundError("Contact message");
      await adminRepo.deleteContactMessage(user.accessToken, idOk.data, user.userId);
      return reply.code(204).send();
    },
  );

  // --- Announcements Management ---
  app.get("/api/v1/admin/announcements", async (request) => {
    const { user } = await requireSuperAdmin(request.headers.authorization);
    const q = z
      .object({
        language: languageCodeEnum.optional(),
        status: blogStatusEnum.optional(),
        q: z.string().max(120).optional(),
        limit: z.coerce.number().int().min(1).max(200).default(50),
        offset: z.coerce.number().int().min(0).default(0),
      })
      .safeParse(request.query);
    if (!q.success) throw new ValidationError("Invalid query parameters", q.error.flatten());
    if (!adminRepo.listAnnouncements) {
      return { total: 0, limit: q.data.limit, offset: q.data.offset, items: [] };
    }
    return adminRepo.listAnnouncements(user.accessToken, q.data);
  });

  app.post("/api/v1/admin/announcements", async (request, reply) => {
    const { user } = await requireSuperAdmin(request.headers.authorization);
    const parsed = announcementCreateSchema.safeParse(request.body);
    if (!parsed.success) throw new ValidationError("Request validation failed", parsed.error.flatten());
    if (!adminRepo.createAnnouncement) throw new NotFoundError("Announcements");
    const created = await adminRepo.createAnnouncement(user.accessToken, user.userId, parsed.data);
    return reply.code(201).send(created);
  });

  app.put<{ Params: { announcement_id: string } }>(
    "/api/v1/admin/announcements/:announcement_id",
    async (request) => {
      const { user } = await requireSuperAdmin(request.headers.authorization);
      const idOk = uuidSchema.safeParse(request.params.announcement_id);
      if (!idOk.success) throw new ValidationError("Invalid announcement_id UUID");
      const parsed = announcementUpdateSchema.safeParse(request.body);
      if (!parsed.success) throw new ValidationError("Request validation failed", parsed.error.flatten());
      if (!adminRepo.updateAnnouncement) throw new NotFoundError("Announcement");
      return adminRepo.updateAnnouncement(user.accessToken, idOk.data, user.userId, parsed.data);
    },
  );

  app.delete<{ Params: { announcement_id: string } }>(
    "/api/v1/admin/announcements/:announcement_id",
    async (request, reply) => {
      const { user } = await requireSuperAdmin(request.headers.authorization);
      const idOk = uuidSchema.safeParse(request.params.announcement_id);
      if (!idOk.success) throw new ValidationError("Invalid announcement_id UUID");
      if (!adminRepo.deleteAnnouncement) throw new NotFoundError("Announcement");
      await adminRepo.deleteAnnouncement(user.accessToken, idOk.data, user.userId);
      return reply.code(204).send();
    },
  );

  // --- CSV Exports ---
  app.get("/api/v1/admin/exports/farmers.csv", async (request, reply) => {
    const { user } = await requireSuperAdmin(request.headers.authorization);
    const result = await adminRepo.listFarmers(user.accessToken, { limit: 1000, offset: 0 });
    const rows = result.items as Array<Record<string, unknown>>;
    await adminRepo.recordExportAudit(user.accessToken, user.userId, "farmers", rows.length);
    const csv = buildCsv(
      [
        "id",
        "full_name",
        "phone",
        "preferred_language",
        "district",
        "state",
        "is_active",
        "farm_count",
        "scan_count",
        "created_at",
      ],
      rows,
    );
    return reply
      .header("Content-Type", "text/csv; charset=utf-8")
      .header("Content-Disposition", 'attachment; filename="cropdoctor-farmers.csv"')
      .send(csv);
  });

  app.get("/api/v1/admin/exports/farms.csv", async (request, reply) => {
    const { user } = await requireSuperAdmin(request.headers.authorization);
    const result = await adminRepo.listFarms(user.accessToken, { limit: 1000, offset: 0 });
    const rows = result.items as Array<Record<string, unknown>>;
    await adminRepo.recordExportAudit(user.accessToken, user.userId, "farms", rows.length);
    const csv = buildCsv(
      [
        "id",
        "name",
        "owner_name",
        "village",
        "district",
        "state",
        "area",
        "area_unit",
        "plot_count",
        "crop_count",
        "created_at",
      ],
      rows,
    );
    return reply
      .header("Content-Type", "text/csv; charset=utf-8")
      .header("Content-Disposition", 'attachment; filename="cropdoctor-farms.csv"')
      .send(csv);
  });

  app.get("/api/v1/admin/exports/scans.csv", async (request, reply) => {
    const { user } = await requireSuperAdmin(request.headers.authorization);
    const result = await adminRepo.listScans(user.accessToken, { limit: 1000, offset: 0 });
    const rows = result.items as Array<Record<string, unknown>>;
    await adminRepo.recordExportAudit(user.accessToken, user.userId, "scans", rows.length);
    const csv = buildCsv(
      [
        "id",
        "owner_name",
        "farm_name",
        "crop_name",
        "predicted_issue",
        "confidence",
        "model_version",
        "is_low_confidence",
        "review_status",
        "created_at",
      ],
      rows,
    );
    return reply
      .header("Content-Type", "text/csv; charset=utf-8")
      .header("Content-Disposition", 'attachment; filename="cropdoctor-scans.csv"')
      .send(csv);
  });

  app.get("/api/v1/admin/app-release", async (request) => {
    await requireSuperAdmin(request.headers.authorization);
    if (!cfg) {
      return { available: false };
    }
    const meta = readAppReleaseMetadata(cfg, 0);
    return meta ?? { available: false };
  });

  app.post("/api/v1/admin/app-release/upload", async (request, reply) => {
    const { user } = await requireSuperAdmin(request.headers.authorization);
    if (!cfg) {
      throw new ValidationError("Server configuration unavailable for APK storage.");
    }
    if (!request.isMultipart()) {
      throw new ValidationError("Expected multipart/form-data request.");
    }

    const part = await request.file({
      limits: { fileSize: MAX_APK_UPLOAD_BYTES, files: 1 },
    });
    if (!part) {
      throw new ValidationError("APK file field is required.");
    }

    const buffer = await part.toBuffer();
    const fields = part.fields as Record<string, { value?: unknown } | undefined>;
    const rawVersionName =
      typeof fields.version_name?.value === "string" ? fields.version_name.value : "1.0.0";
    const rawVersionCode =
      typeof fields.version_code?.value === "string"
        ? Number.parseInt(fields.version_code.value, 10)
        : 1;
    const rawNotes =
      typeof fields.release_notes?.value === "string" ? fields.release_notes.value : null;

    const saved = saveUploadedApk(cfg, {
      buffer,
      originalFilename: part.filename,
      versionName: rawVersionName,
      versionCode: Number.isFinite(rawVersionCode) ? rawVersionCode : 1,
      releaseNotes: rawNotes,
      uploadedBy: user.email || user.userId,
    });

    request.log.info(
      {
        event: "admin_apk_uploaded",
        admin_id: user.userId,
        version_name: saved.version_name,
        version_code: saved.version_code,
        size_bytes: saved.size_bytes,
      },
      "Super Admin uploaded new Android release APK",
    );

    return reply.code(201).send(saved);
  });
}
