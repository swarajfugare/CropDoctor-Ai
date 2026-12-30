import { FastifyInstance } from "fastify";
import { z } from "zod";
import { AuthenticatedUser, ensureSuperAdmin } from "../middleware/auth.js";
import { AdminRepository } from "../repositories/adminRepo.js";
import { ProfileRepository } from "../repositories/profileRepo.js";
import {
  advisoryCreateSchema,
  advisoryStatusEnum,
  advisoryUpdateSchema,
  blogCreateSchema,
  blogStatusEnum,
  blogUpdateSchema,
  diseaseCreateSchema,
  diseaseUpdateSchema,
  isoDateSchema,
  languageCodeEnum,
  scanReviewSchema,
  uuidSchema,
} from "../schemas/api.js";
import { NotFoundError, ValidationError } from "../utils/errors.js";

const paginationSchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(20),
  offset: z.coerce.number().int().min(0).default(0),
});

export function registerAdminRoutes(
  app: FastifyInstance,
  authenticate: (authHeader: string | undefined) => Promise<AuthenticatedUser>,
  profileRepo: ProfileRepository,
  adminRepo: AdminRepository,
): void {
  async function requireSuperAdmin(authHeader: string | undefined) {
    const user = await authenticate(authHeader);
    const profile = await profileRepo.getById(user.userId, user.accessToken);
    if (!profile) throw new NotFoundError("Profile");
    ensureSuperAdmin(profile.role, profile.is_active);
    return { user, profile };
  }

  // --- General Admin ---
  app.get("/api/v1/admin/me", async (request) => {
    const { user, profile } = await requireSuperAdmin(request.headers.authorization);
    return {
      user_id: user.userId,
      email: user.email,
      full_name: profile.full_name,
      role: profile.role,
      is_active: profile.is_active,
    };
  });

  app.get("/api/v1/admin/overview", async (request) => {
    const { user } = await requireSuperAdmin(request.headers.authorization);
    return adminRepo.getOverview(user.accessToken);
  });

  app.get<{ Querystring: { limit?: string } }>("/api/v1/admin/audit-logs", async (request) => {
    const { user } = await requireSuperAdmin(request.headers.authorization);
    const parsed = z
      .object({ limit: z.coerce.number().int().min(1).max(200).default(50) })
      .safeParse(request.query);
    if (!parsed.success) throw new ValidationError("Invalid limit", parsed.error.flatten());
    return adminRepo.listAuditLogs(user.accessToken, parsed.data.limit);
  });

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
}
