import { FastifyInstance } from "fastify";
import { z } from "zod";
import { AuthenticatedUser, ensureSuperAdmin } from "../middleware/auth.js";
import { AdminRepository } from "../repositories/adminRepo.js";
import {
  NotificationCategory,
  NotificationRepository,
  NotificationTargetType,
} from "../repositories/notificationRepo.js";
import { ProfileRepository } from "../repositories/profileRepo.js";
import { FcmService } from "../services/fcmService.js";
import { ForbiddenError, ValidationError } from "../utils/errors.js";

const deviceTokenSchema = z.object({
  device_token: z.string().trim().min(10).max(4096),
  platform: z.enum(["android", "ios", "web"]).default("android"),
  app_version: z.string().trim().max(64).nullable().optional(),
  language: z.enum(["mr", "hi", "en"]).default("mr"),
});

const deactivateTokenSchema = z.object({
  device_token: z.string().trim().min(10).max(4096),
});

const preferencesPatchSchema = z.object({
  advisories_enabled: z.boolean().optional(),
  scan_updates_enabled: z.boolean().optional(),
  weather_alerts_enabled: z.boolean().optional(),
  announcements_enabled: z.boolean().optional(),
});

const adminSendNotificationSchema = z.object({
  title: z.string().trim().min(2).max(120),
  body: z.string().trim().min(2).max(1000),
  category: z
    .enum(["advisories", "scan_updates", "weather_alerts", "announcements"])
    .default("advisories"),
  language: z.enum(["mr", "hi", "en", "all"]).default("mr"),
  target_type: z.enum(["all", "language", "district", "crop", "user_ids"]).default("all"),
  target_payload: z.record(z.unknown()).default({}),
  deep_link: z.string().trim().min(1).max(200).default("/dashboard"),
});

export function registerNotificationRoutes(
  app: FastifyInstance,
  authenticate: (authHeader: string | undefined) => Promise<AuthenticatedUser>,
  profileRepo: ProfileRepository,
  notificationRepo: NotificationRepository,
  fcmService: FcmService,
  _adminRepo: AdminRepository,
): void {
  async function requireSuperAdmin(authHeader: string | undefined): Promise<AuthenticatedUser> {
    const user = await authenticate(authHeader);
    const profile = await profileRepo.getById(user.userId, user.accessToken);
    if (!profile) {
      throw new ForbiddenError("Super admin profile not found");
    }
    ensureSuperAdmin(profile.role, profile.is_active);
    return user;
  }

  app.post("/api/v1/notifications/device-token", async (request, reply) => {
    const user = await authenticate(request.headers.authorization);
    const parsed = deviceTokenSchema.safeParse(request.body);
    if (!parsed.success) {
      throw new ValidationError("Invalid device token payload", parsed.error.flatten());
    }
    const saved = await notificationRepo.upsertDeviceToken(
      user.userId,
      user.accessToken,
      parsed.data,
    );
    return reply.code(200).send({
      status: "registered",
      device_registration: saved,
    });
  });

  app.delete("/api/v1/notifications/device-token", async (request, reply) => {
    const user = await authenticate(request.headers.authorization);
    const parsed = deactivateTokenSchema.safeParse(request.body);
    if (!parsed.success) {
      throw new ValidationError("Invalid device_token", parsed.error.flatten());
    }
    await notificationRepo.deactivateDeviceToken(
      user.userId,
      user.accessToken,
      parsed.data.device_token,
    );
    return reply.code(200).send({ status: "deactivated" });
  });

  app.get("/api/v1/notifications/preferences", async (request) => {
    const user = await authenticate(request.headers.authorization);
    return notificationRepo.getPreferences(user.userId, user.accessToken);
  });

  app.put("/api/v1/notifications/preferences", async (request) => {
    const user = await authenticate(request.headers.authorization);
    const parsed = preferencesPatchSchema.safeParse(request.body);
    if (!parsed.success) {
      throw new ValidationError("Invalid preferences payload", parsed.error.flatten());
    }
    return notificationRepo.updatePreferences(user.userId, user.accessToken, parsed.data);
  });

  app.get("/api/v1/admin/notifications/status", async (request) => {
    const user = await requireSuperAdmin(request.headers.authorization);
    const summary = await notificationRepo.getStatusSummary(user.accessToken);
    return {
      fcm_configured: fcmService.isConfigured(),
      ...summary,
    };
  });

  app.get("/api/v1/admin/notifications", async (request) => {
    const user = await requireSuperAdmin(request.headers.authorization);
    const q = request.query as { limit?: string; offset?: string };
    const limit = Math.min(100, Math.max(1, Number(q.limit ?? "20") || 20));
    const offset = Math.max(0, Number(q.offset ?? "0") || 0);
    const res = await notificationRepo.listAdminNotifications(user.accessToken, limit, offset);
    return {
      ...res,
      limit,
      offset,
      fcm_configured: fcmService.isConfigured(),
    };
  });

  app.post("/api/v1/admin/notifications", async (request, reply) => {
    const user = await requireSuperAdmin(request.headers.authorization);
    const parsed = adminSendNotificationSchema.safeParse(request.body);
    if (!parsed.success) {
      throw new ValidationError("Invalid notification payload", parsed.error.flatten());
    }

    const input = parsed.data;
    const devices = await notificationRepo.resolveTargetDevices(user.accessToken, {
      target_type: input.target_type as NotificationTargetType,
      target_payload: input.target_payload,
      category: input.category as NotificationCategory,
    });

    const record = await notificationRepo.createNotificationRecord(user.accessToken, {
      title: input.title,
      body: input.body,
      category: input.category,
      language: input.language,
      target_type: input.target_type,
      target_payload: input.target_payload,
      deep_link: input.deep_link,
      sent_by: user.userId,
      recipient_count: devices.length,
    });

    const now = new Date().toISOString();
    let deliveredCount = 0;
    let failedCount = 0;
    let errorSummary: string | null = null;

    if (devices.length === 0) {
      errorSummary = "No active registered devices matched the selected audience.";
    } else if (!fcmService.isConfigured()) {
      failedCount = devices.length;
      errorSummary =
        "Firebase Cloud Messaging credentials are not configured on the server (FCM_PROJECT_ID / GOOGLE_APPLICATION_CREDENTIALS).";
      await notificationRepo.insertDeliveries(
        user.accessToken,
        devices.map((d) => ({
          notification_id: record.id,
          user_id: d.user_id,
          device_registration_id: d.id,
          status: "failed",
          provider_message_id: null,
          error_message: errorSummary,
          sent_at: now,
        })),
      );
    } else {
      const deliveries: Array<{
        notification_id: string;
        user_id: string;
        device_registration_id: string | null;
        status: "delivered" | "failed" | "skipped";
        provider_message_id: string | null;
        error_message: string | null;
        sent_at: string | null;
      }> = [];

      for (const dev of devices) {
        const res = await fcmService.sendToToken({
          token: dev.device_token,
          title: input.title,
          body: input.body,
          category: input.category,
          deepLink: input.deep_link,
          notificationId: record.id,
        });
        if (res.ok) {
          deliveredCount += 1;
          deliveries.push({
            notification_id: record.id,
            user_id: dev.user_id,
            device_registration_id: dev.id,
            status: "delivered",
            provider_message_id: res.messageId ?? null,
            error_message: null,
            sent_at: new Date().toISOString(),
          });
        } else {
          failedCount += 1;
          if (!errorSummary) {
            errorSummary = res.errorMessage ?? res.errorCode ?? "FCM delivery error";
          }
          if (res.invalidToken) {
            await notificationRepo.markDeviceTokenInactiveById(user.accessToken, dev.id);
          }
          deliveries.push({
            notification_id: record.id,
            user_id: dev.user_id,
            device_registration_id: dev.id,
            status: "failed",
            provider_message_id: null,
            error_message: res.errorMessage ?? res.errorCode ?? "FCM delivery error",
            sent_at: new Date().toISOString(),
          });
        }
      }
      await notificationRepo.insertDeliveries(user.accessToken, deliveries);
    }

    const finalStatus: "sent" | "partial" | "failed" =
      deliveredCount > 0 && failedCount === 0
        ? "sent"
        : deliveredCount > 0 && failedCount > 0
          ? "partial"
          : "failed";

    const finalized = await notificationRepo.finalizeNotificationRecord(
      user.accessToken,
      record.id,
      {
        status: finalStatus,
        delivered_count: deliveredCount,
        failed_count: failedCount,
        error_summary: errorSummary,
        sent_at: now,
      },
    );

    await notificationRepo.insertAuditLog(user.accessToken, {
      actor_id: user.userId,
      action: "send_push_notification",
      target_type: "notification",
      target_id: record.id,
      metadata: {
        category: input.category,
        target_type: input.target_type,
        recipient_count: devices.length,
        delivered_count: deliveredCount,
        failed_count: failedCount,
        status: finalStatus,
      },
    });

    return reply.code(201).send({
      notification: finalized,
      fcm_configured: fcmService.isConfigured(),
    });
  });
}
