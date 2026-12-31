import fs from "node:fs";
import path from "node:path";
import { FastifyInstance } from "fastify";
import { z } from "zod";
import { NodeApiConfig } from "../config/env.js";
import { PublicRepository } from "../repositories/publicRepo.js";
import { ScanRepository } from "../repositories/scanRepo.js";
import {
  contactSubmitSchema,
  languageCodeEnum,
  slugSchema,
  uuidSchema,
} from "../schemas/api.js";
import { EmailService } from "../services/emailService.js";
import { SettingsService } from "../services/settingsService.js";
import {
  hashShortShareCode,
  isShortShareCode,
  PublicSharedReportPayload,
  ShortShareStore,
  verifyShareToken,
} from "../services/shareTokenService.js";
import { AppError, NotFoundError, ValidationError } from "../utils/errors.js";
import { readAppReleaseMetadata, resolveDownloadsDir } from "../utils/appReleaseStorage.js";

const diseaseQuerySchema = z.object({
  language: languageCodeEnum.default("mr"),
  crop_name: z.string().max(120).optional(),
  q: z.string().max(120).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  offset: z.coerce.number().int().min(0).default(0),
});

const blogQuerySchema = z.object({
  language: languageCodeEnum.default("mr"),
  q: z.string().max(120).optional(),
  limit: z.coerce.number().int().min(1).max(50).default(12),
  offset: z.coerce.number().int().min(0).default(0),
});

export function registerPublicRoutes(
  app: FastifyInstance,
  cfg: NodeApiConfig,
  publicRepo: PublicRepository,
  emailService: EmailService,
  shareDeps?: {
    scanRepo?: ScanRepository;
    shortShareStore?: ShortShareStore;
    settingsService?: SettingsService;
  },
): void {
  // Single-process in-memory sliding window rate limiter for /public/contact.
  // Note: In multi-instance deployments, a shared store (e.g., Redis) is required.
  const contactHits = new Map<string, number[]>();

  function checkContactRateLimit(clientIp: string): void {
    const now = Date.now();
    const cutoff = now - cfg.contactRateLimitWindowMs;
    const recent = (contactHits.get(clientIp) ?? []).filter((ts) => ts >= cutoff);
    if (recent.length >= cfg.contactRateLimitMax) {
      throw new AppError(
        429,
        "RATE_LIMITED",
        "Too many contact submissions. Please wait before trying again.",
      );
    }
    recent.push(now);
    contactHits.set(clientIp, recent);
  }

  app.get("/api/v1/public/config", async (_request, reply) => {
    const effective = shareDeps?.settingsService
      ? await shareDeps.settingsService.getEffectiveSettings()
      : null;
    reply.header("Cache-Control", "public, max-age=30");
    if (!effective) {
      return { available: false };
    }
    return {
      available: true,
      general: {
        platform_name: effective.general.platform_name,
        default_language: effective.general.default_language,
        maintenance_mode: effective.general.maintenance_mode || effective.maintenance.maintenance_mode,
        public_registration_enabled:
          effective.general.public_registration_enabled && effective.farmers.allow_new_registration,
        platform_announcement_banner: effective.general.platform_announcement_banner,
      },
      website: effective.website,
      android: effective.android,
      localization: effective.localization,
      content: effective.content,
      maintenance: {
        maintenance_mode: effective.maintenance.maintenance_mode,
        maintenance_message: effective.maintenance.maintenance_message,
        website_maintenance_notice: effective.maintenance.website_maintenance_notice,
        android_maintenance_notice: effective.maintenance.android_maintenance_notice,
      },
    };
  });

  app.get("/api/v1/public/diseases", async (request, reply) => {
    const parsed = diseaseQuerySchema.safeParse(request.query);
    if (!parsed.success) {
      throw new ValidationError("Invalid query parameters", parsed.error.flatten());
    }
    reply.header("Cache-Control", "public, max-age=300, stale-while-revalidate=600");
    return publicRepo.listPublishedDiseases(parsed.data);
  });

  app.get<{ Params: { disease_id: string } }>(
    "/api/v1/public/diseases/:disease_id",
    async (request, reply) => {
      const idOk = uuidSchema.safeParse(request.params.disease_id);
      if (!idOk.success) throw new ValidationError("Invalid disease_id UUID");
      const item = await publicRepo.getPublishedDiseaseById(idOk.data);
      if (!item) throw new NotFoundError("Disease knowledge entry");
      reply.header("Cache-Control", "public, max-age=300, stale-while-revalidate=600");
      return item;
    },
  );

  app.get("/api/v1/public/blogs", async (request, reply) => {
    const parsed = blogQuerySchema.safeParse(request.query);
    if (!parsed.success) {
      throw new ValidationError("Invalid query parameters", parsed.error.flatten());
    }
    reply.header("Cache-Control", "public, max-age=300, stale-while-revalidate=600");
    return publicRepo.listPublishedBlogs(parsed.data);
  });

  app.get<{ Params: { slug: string }; Querystring: { language?: string } }>(
    "/api/v1/public/blogs/:slug",
    async (request, reply) => {
      const slugOk = slugSchema.safeParse(request.params.slug);
      if (!slugOk.success) throw new ValidationError("Invalid blog slug");
      const langOk = languageCodeEnum.default("mr").safeParse(request.query.language);
      if (!langOk.success) throw new ValidationError("Invalid language");
      const item = await publicRepo.getPublishedBlogBySlug(slugOk.data, langOk.data);
      if (!item) throw new NotFoundError("Blog post");
      reply.header("Cache-Control", "public, max-age=300, stale-while-revalidate=600");
      return item;
    },
  );

  app.get<{ Params: { token: string } }>(
    "/api/v1/public/shared-reports/:token",
    async (request, reply) => {
      const rawToken = request.params.token;
      let payload: PublicSharedReportPayload | null = null;

      if (isShortShareCode(rawToken)) {
        const codeHash = hashShortShareCode(rawToken, cfg.supabaseJwtSecret);
        const memEntry = shareDeps?.shortShareStore?.getActiveByCodeHash(codeHash);
        if (memEntry) {
          payload = memEntry.payload;
        } else if (shareDeps?.scanRepo?.findActiveShareByCodeHash) {
          const dbShareState = await shareDeps.scanRepo.findActiveShareByCodeHash(codeHash);
          if (
            dbShareState &&
            dbShareState.active === true &&
            typeof dbShareState.expires_at === "string" &&
            Date.parse(dbShareState.expires_at) > Date.now() &&
            dbShareState.snapshot &&
            typeof dbShareState.snapshot === "object"
          ) {
            payload = dbShareState.snapshot as PublicSharedReportPayload;
          }
        }
      } else {
        const verified = verifyShareToken(rawToken, cfg.supabaseJwtSecret);
        if (verified) {
          const revokedMem = shareDeps?.shortShareStore?.isJtiRevoked(verified.jti) ?? false;
          const revokedDb =
            !revokedMem && shareDeps?.scanRepo?.isShareJtiRevoked
              ? await shareDeps.scanRepo.isShareJtiRevoked(verified.jti)
              : false;
          if (!revokedMem && !revokedDb) {
            payload = verified;
          }
        }
      }

      if (!payload) {
        throw new NotFoundError("Shared report link is invalid, revoked, or has expired");
      }
      reply.header("Cache-Control", "public, max-age=60");
      return {
        scan_date: payload.scan_date,
        crop_name: payload.crop_name,
        confidence: payload.confidence,
        is_low_confidence: payload.is_low_confidence,
        expires_at: new Date(payload.exp * 1000).toISOString(),
        report: payload.report,
      };
    },
  );

  app.get("/api/v1/public/announcements", async (request, reply) => {
    const q = z
      .object({
        language: languageCodeEnum.default("mr"),
        limit: z.coerce.number().int().min(1).max(50).default(10),
        offset: z.coerce.number().int().min(0).default(0),
      })
      .safeParse(request.query);
    if (!q.success) throw new ValidationError("Invalid query parameters", q.error.flatten());
    if (!publicRepo.listPublishedAnnouncements) {
      return { total: 0, limit: q.data.limit, offset: q.data.offset, items: [] };
    }
    const result = await publicRepo.listPublishedAnnouncements(q.data);
    reply.header("Cache-Control", "public, max-age=120, stale-while-revalidate=300");
    return result;
  });

  app.post("/api/v1/public/contact", async (request, reply) => {
    const parsed = contactSubmitSchema.safeParse(request.body);
    if (!parsed.success) {
      throw new ValidationError("Request validation failed", parsed.error.flatten());
    }
    if (parsed.data.website.trim().length > 0) {
      throw new ValidationError("Submission rejected.");
    }

    checkContactRateLimit(request.ip || "unknown");

    let saved: { id: string; created_at: string } | null = null;
    if (publicRepo.createContactMessage) {
      saved = await publicRepo.createContactMessage({
        name: parsed.data.name,
        email: parsed.data.email,
        mobile_number: parsed.data.mobile_number,
        category: parsed.data.category,
        subject: parsed.data.subject,
        message: parsed.data.message,
        language: parsed.data.language,
      });
    }

    let emailAccepted = false;
    try {
      await emailService.sendContactNotification({
        sender_name: parsed.data.name,
        sender_email: parsed.data.email,
        subject: parsed.data.subject,
        message: parsed.data.message,
        language: parsed.data.language,
      });
      emailAccepted = true;
    } catch {
      // Best-effort notification: DB persistence is primary.
    }

    return reply.code(201).send({
      status: "saved",
      id: saved?.id ?? null,
      created_at: saved?.created_at ?? new Date().toISOString(),
      email_accepted: emailAccepted,
      message: "Your message has been saved and received by our team.",
    });
  });

  // --- Signed Production APK Release & Download Endpoints ---
  let apkDownloadCount = 0;

  app.get("/api/v1/public/app-release", async (_request, reply) => {
    const meta = readAppReleaseMetadata(cfg, apkDownloadCount);
    if (!meta) {
      throw new NotFoundError("Android release APK");
    }
    reply.header("Cache-Control", "public, max-age=60");
    return meta;
  });

  app.get("/download/cropdoctor-ai-latest.apk", async (request, reply) => {
    const dir = resolveDownloadsDir(cfg, false);
    if (!dir) {
      throw new NotFoundError("Android release APK");
    }
    const apkPath = path.join(dir, "cropdoctor-ai-latest.apk");
    const stat = fs.statSync(apkPath);
    const meta = readAppReleaseMetadata(cfg, apkDownloadCount);
    const downloadFilename =
      typeof meta?.download_filename === "string" && meta.download_filename.trim()
        ? meta.download_filename.trim()
        : "cropdoctor-ai-latest.apk";

    apkDownloadCount += 1;
    request.log.info(
      {
        event: "apk_download",
        filename: downloadFilename,
        size_bytes: stat.size,
        download_count: apkDownloadCount,
      },
      "Serving signed Android release APK",
    );

    reply.header("Content-Type", "application/vnd.android.package-archive");
    reply.header("Content-Disposition", `attachment; filename="${downloadFilename}"`);
    reply.header("Content-Length", String(stat.size));
    reply.header("X-Content-Type-Options", "nosniff");
    reply.header("Cache-Control", "public, max-age=60");

    if (request.method === "HEAD") {
      return reply.code(200).send();
    }
    return reply.send(fs.createReadStream(apkPath));
  });
}
