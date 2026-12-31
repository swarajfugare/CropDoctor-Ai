import { FastifyInstance } from "fastify";
import { z } from "zod";
import { NodeApiConfig } from "../config/env.js";
import { AuthenticatedUser, ensureSuperAdmin } from "../middleware/auth.js";
import { AdminRepository } from "../repositories/adminRepo.js";
import { ProfileRepository } from "../repositories/profileRepo.js";
import { isSettingsCategory } from "../schemas/settings.js";
import { EmailService } from "../services/emailService.js";
import { GeminiCropAdapter } from "../services/geminiAdapter.js";
import { SettingsService } from "../services/settingsService.js";
import { readAppReleaseMetadata } from "../utils/appReleaseStorage.js";
import { NotFoundError, ValidationError } from "../utils/errors.js";

export function registerSettingsRoutes(
  app: FastifyInstance,
  cfg: NodeApiConfig,
  authenticate: (authHeader: string | undefined) => Promise<AuthenticatedUser>,
  profileRepo: ProfileRepository,
  adminRepo: AdminRepository,
  settingsService: SettingsService,
  deps?: {
    geminiAdapter?: GeminiCropAdapter;
    emailService?: EmailService;
  },
): void {
  async function requireSuperAdmin(authHeader: string | undefined) {
    const user = await authenticate(authHeader);
    const profile = await profileRepo.getById(user.userId, user.accessToken);
    ensureSuperAdmin(profile?.role ?? "", profile?.is_active ?? false);
    return { user, profile };
  }

  app.get("/api/v1/admin/settings", async (request) => {
    const { user } = await requireSuperAdmin(request.headers.authorization);
    return settingsService.getAllForAdmin(user.accessToken);
  });

  app.get("/api/v1/admin/settings/history", async (request) => {
    const { user } = await requireSuperAdmin(request.headers.authorization);
    const q = z
      .object({
        category: z.string().trim().max(60).optional(),
        action: z.enum(["update", "reset_category", "reset_key"]).optional(),
        q: z.string().trim().max(120).optional(),
        limit: z.coerce.number().int().min(1).max(200).default(50),
      })
      .safeParse(request.query);
    if (!q.success) {
      throw new ValidationError("Invalid history query parameters.", q.error.flatten());
    }
    return settingsService.listHistory(user.accessToken, q.data);
  });

  app.get("/api/v1/admin/settings/system-status", async (request) => {
    const { user } = await requireSuperAdmin(request.headers.authorization);
    const overview = await adminRepo.getOverview(user.accessToken);
    const aiHealth = deps?.geminiAdapter ? await deps.geminiAdapter.diagnose() : null;
    const apk = readAppReleaseMetadata(cfg, 0);

    return {
      api: {
        status: "healthy",
        app_name: cfg.appName,
        app_version: cfg.appVersion,
        node_env: cfg.nodeEnv,
      },
      database: {
        connected: true,
        total_farmers: overview.total_farmers,
        total_farms: overview.total_farms,
        total_plots: overview.total_plots,
        total_crops: overview.total_crops,
        total_scans: overview.total_scans,
        pending_scan_reviews: overview.pending_scan_reviews,
      },
      storage: {
        scans_bucket: cfg.supabaseStorageBucketScans,
        signed_url_expires_seconds: cfg.signedUrlExpiresSeconds,
        max_upload_mb: Math.round(cfg.maxUploadSizeBytes / (1024 * 1024)),
        apk_available: Boolean(apk?.available),
        apk_version: apk?.version_name ?? null,
      },
      ai: {
        configured: Boolean(cfg.geminiApiKey),
        model: cfg.geminiModel,
        reachable: aiHealth?.reachable ?? false,
        latency_ms: aiHealth?.latency_ms ?? null,
        error_code: aiHealth?.error_code ?? null,
      },
      email: {
        smtp_configured: Boolean(cfg.smtpHost && cfg.smtpFromEmail),
        smtp_host: cfg.smtpHost || null,
        smtp_port: cfg.smtpPort,
        smtp_use_tls: cfg.smtpUseTls,
        from_email: cfg.smtpFromEmail || null,
        admin_contact_email: cfg.contactAdminEmail || null,
      },
      fcm: {
        configured: Boolean(cfg.fcmProjectId && (cfg.fcmServiceAccountJson || cfg.googleApplicationCredentials)),
        project_id: cfg.fcmProjectId || null,
      },
    };
  });

  app.post("/api/v1/admin/settings/test-email", async (request) => {
    const { user } = await requireSuperAdmin(request.headers.authorization);
    const body = z
      .object({
        to_email: z.string().trim().email().optional(),
      })
      .safeParse(request.body ?? {});
    if (!body.success) {
      throw new ValidationError("Invalid email address.", body.error.flatten());
    }
    if (!deps?.emailService || !cfg.smtpHost || !cfg.smtpFromEmail) {
      return {
        sent: false,
        configured: false,
        message: "SMTP is not configured in server environment variables.",
      };
    }
    const target = body.data.to_email || cfg.contactAdminEmail || user.email;
    if (!target) {
      throw new ValidationError("No recipient email address available.");
    }
    try {
      await deps.emailService.sendContactNotification({
        sender_name: "CropDoctor AI Super Admin",
        sender_email: cfg.smtpFromEmail,
        subject: "CropDoctor AI SMTP Diagnostic Test",
        message: `SMTP test triggered by Super Admin (${user.email ?? user.userId}) at ${new Date().toISOString()}.`,
        language: "en",
      });
      return {
        sent: true,
        configured: true,
        status: "accepted_by_smtp",
        message: `Test email accepted by SMTP server for ${target}.`,
      };
    } catch (err) {
      return {
        sent: false,
        configured: true,
        status: "smtp_failed",
        message: err instanceof Error ? err.message : "SMTP test failed.",
      };
    }
  });

  app.get("/api/v1/admin/settings/:category", async (request) => {
    const { user } = await requireSuperAdmin(request.headers.authorization);
    const { category } = request.params as { category: string };
    if (!isSettingsCategory(category)) {
      throw new NotFoundError("Settings category");
    }
    const all = await settingsService.getAllForAdmin(user.accessToken);
    return {
      category,
      values: all.settings[category],
      defaults: all.defaults[category],
      storage_backend: all.storage_backend,
      last_updated_at: all.last_updated_at,
    };
  });

  app.put("/api/v1/admin/settings/:category", async (request) => {
    const { user } = await requireSuperAdmin(request.headers.authorization);
    const { category } = request.params as { category: string };
    if (!isSettingsCategory(category)) {
      throw new NotFoundError("Settings category");
    }
    const payload = (request.body ?? {}) as Record<string, unknown>;
    return settingsService.updateCategory(
      user.accessToken,
      user.userId,
      user.email ?? null,
      category,
      payload,
    );
  });

  app.post("/api/v1/admin/settings/:category/reset", async (request) => {
    const { user } = await requireSuperAdmin(request.headers.authorization);
    const { category } = request.params as { category: string };
    if (!isSettingsCategory(category)) {
      throw new NotFoundError("Settings category");
    }
    return settingsService.resetCategory(
      user.accessToken,
      user.userId,
      user.email ?? null,
      category,
    );
  });

  app.post("/api/v1/admin/settings/:category/reset-key", async (request) => {
    const { user } = await requireSuperAdmin(request.headers.authorization);
    const { category } = request.params as { category: string };
    if (!isSettingsCategory(category)) {
      throw new NotFoundError("Settings category");
    }
    const body = z.object({ key: z.string().trim().min(1).max(80) }).safeParse(request.body ?? {});
    if (!body.success) {
      throw new ValidationError("Setting key is required.");
    }
    return settingsService.resetKey(
      user.accessToken,
      user.userId,
      user.email ?? null,
      category,
      body.data.key,
    );
  });
}
