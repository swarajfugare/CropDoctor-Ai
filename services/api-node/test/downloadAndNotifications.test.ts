import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { buildApp } from "../src/app.js";
import { loadConfig } from "../src/config/env.js";
import { NotificationRepository } from "../src/repositories/notificationRepo.js";
import { ProfileRepository } from "../src/repositories/profileRepo.js";
import { FcmService } from "../src/services/fcmService.js";

function makeFakeProfileRepo(role: "farmer" | "super_admin"): ProfileRepository {
  return {
    async getById(userId) {
      return {
        id: userId,
        full_name: "Test User",
        phone: null,
        preferred_language: "mr",
        role,
        district: "Nashik",
        state: "Maharashtra",
        is_active: true,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };
    },
    async upsertForNewUser() {
      throw new Error("not implemented");
    },
    async update() {
      throw new Error("not implemented");
    },
  };
}

function makeFakeNotificationRepo(): NotificationRepository {
  return {
    async upsertDeviceToken(userId, _token, input) {
      const now = new Date().toISOString();
      return {
        id: "11111111-1111-4111-8111-111111111111",
        user_id: userId,
        device_token: input.device_token,
        platform: input.platform,
        app_version: input.app_version ?? null,
        language: input.language,
        is_active: true,
        last_seen_at: now,
        created_at: now,
        updated_at: now,
      };
    },
    async deactivateDeviceToken() {},
    async getPreferences(userId) {
      return {
        user_id: userId,
        advisories_enabled: true,
        scan_updates_enabled: true,
        weather_alerts_enabled: true,
        announcements_enabled: true,
        updated_at: new Date().toISOString(),
      };
    },
    async updatePreferences(userId, _token, patch) {
      return {
        user_id: userId,
        advisories_enabled: patch.advisories_enabled ?? true,
        scan_updates_enabled: patch.scan_updates_enabled ?? true,
        weather_alerts_enabled: patch.weather_alerts_enabled ?? true,
        announcements_enabled: patch.announcements_enabled ?? true,
        updated_at: new Date().toISOString(),
      };
    },
    async getStatusSummary() {
      return {
        active_devices_count: 1,
        total_notifications_sent: 0,
        total_deliveries: 0,
        failed_deliveries: 0,
      };
    },
    async listAdminNotifications() {
      return { items: [], total: 0 };
    },
    async resolveTargetDevices() {
      return [
        {
          id: "11111111-1111-4111-8111-111111111111",
          user_id: "22222222-2222-4222-8222-222222222222",
          device_token: "fcm_test_token_1234567890",
          language: "mr",
        },
      ];
    },
    async createNotificationRecord(_token, input) {
      return {
        id: "33333333-3333-4333-8333-333333333333",
        ...input,
        status: "pending",
        delivered_count: 0,
        failed_count: 0,
        error_summary: null,
        created_at: new Date().toISOString(),
        sent_at: null,
      };
    },
    async finalizeNotificationRecord(_token, notificationId, patch) {
      return {
        id: notificationId,
        title: "Test Alert",
        body: "Test Body",
        category: "advisories",
        language: "mr",
        target_type: "all",
        target_payload: {},
        deep_link: "/dashboard",
        sent_by: "99999999-9999-4999-8999-999999999999",
        recipient_count: 1,
        created_at: new Date().toISOString(),
        ...patch,
      };
    },
    async insertDeliveries() {},
    async markDeviceTokenInactiveById() {},
    async insertAuditLog() {},
  };
}

const unconfiguredFcm: FcmService = {
  isConfigured: () => false,
  async sendToToken() {
    return {
      ok: false,
      errorCode: "FCM_NOT_CONFIGURED",
      errorMessage: "FCM not configured",
    };
  },
};

describe("APK Download & Push Notifications API", () => {
  it("serves signed APK metadata and streams APK file", async () => {
    const app = await buildApp({
      config: loadConfig({
        ...process.env,
        NODE_ENV: "test",
        SUPABASE_URL: "https://example.supabase.co",
        SUPABASE_ANON_KEY: "anon-key",
      }),
    });

    const metaRes = await app.inject({ method: "GET", url: "/api/v1/public/app-release" });
    expect(metaRes.statusCode).toBe(200);
    const meta = metaRes.json();
    expect(meta.application_id).toBe("com.cropdoctor.ai");
    expect(meta.download_url).toBe("/download/cropdoctor-ai-latest.apk");
    expect(meta.size_bytes).toBeGreaterThan(100_000);

    const headRes = await app.inject({ method: "HEAD", url: "/download/cropdoctor-ai-latest.apk" });
    expect(headRes.statusCode).toBe(200);
    expect(headRes.headers["content-type"]).toBe("application/vnd.android.package-archive");
    expect(headRes.headers["content-disposition"]).toContain("attachment;");

    await app.close();
  });

  it("registers device token and updates notification preferences for authenticated user", async () => {
    const app = await buildApp({
      config: loadConfig({
        ...process.env,
        NODE_ENV: "test",
        SUPABASE_URL: "https://example.supabase.co",
        SUPABASE_ANON_KEY: "anon-key",
      }),
      jwtVerifier: async () => ({
        userId: "22222222-2222-4222-8222-222222222222",
        email: "farmer@example.com",
        accessToken: "fake-jwt",
      }),
      profileRepo: makeFakeProfileRepo("farmer"),
      notificationRepo: makeFakeNotificationRepo(),
      fcmService: unconfiguredFcm,
    });

    const regRes = await app.inject({
      method: "POST",
      url: "/api/v1/notifications/device-token",
      headers: { authorization: "Bearer fake-jwt" },
      payload: {
        device_token: "fcm_test_token_1234567890",
        platform: "android",
        app_version: "0.9.0-rc1",
        language: "mr",
      },
    });
    expect(regRes.statusCode).toBe(200);
    expect(regRes.json().status).toBe("registered");

    const prefRes = await app.inject({
      method: "PUT",
      url: "/api/v1/notifications/preferences",
      headers: { authorization: "Bearer fake-jwt" },
      payload: { weather_alerts_enabled: false },
    });
    expect(prefRes.statusCode).toBe(200);
    expect(prefRes.json().weather_alerts_enabled).toBe(false);

    // Non-admin must be forbidden from admin notification dispatch
    const forbiddenRes = await app.inject({
      method: "POST",
      url: "/api/v1/admin/notifications",
      headers: { authorization: "Bearer fake-jwt" },
      payload: { title: "Alert", body: "Test alert" },
    });
    expect(forbiddenRes.statusCode).toBe(403);

    await app.close();
  });

  it("records honest failed delivery when FCM credentials are unconfigured", async () => {
    const app = await buildApp({
      config: loadConfig({
        ...process.env,
        NODE_ENV: "test",
        SUPABASE_URL: "https://example.supabase.co",
        SUPABASE_ANON_KEY: "anon-key",
      }),
      jwtVerifier: async () => ({
        userId: "99999999-9999-4999-8999-999999999999",
        email: "admin@example.com",
        accessToken: "admin-jwt",
      }),
      profileRepo: makeFakeProfileRepo("super_admin"),
      notificationRepo: makeFakeNotificationRepo(),
      fcmService: unconfiguredFcm,
    });

    const sendRes = await app.inject({
      method: "POST",
      url: "/api/v1/admin/notifications",
      headers: { authorization: "Bearer admin-jwt" },
      payload: {
        title: "Test Alert",
        body: "Test Body",
        category: "advisories",
        language: "mr",
        target_type: "all",
      },
    });
    expect(sendRes.statusCode).toBe(201);
    const json = sendRes.json();
    expect(json.fcm_configured).toBe(false);
    expect(json.notification.status).toBe("failed");
    expect(json.notification.delivered_count).toBe(0);
    expect(json.notification.failed_count).toBe(1);

    await app.close();
  });

  it("allows Super Admin to upload a valid APK and serves it on website download endpoints", async () => {
    const tmpWebDir = fs.mkdtempSync(path.join(os.tmpdir(), "cropdoctor-apk-test-"));
    try {
      const cfg = loadConfig({
        ...process.env,
        NODE_ENV: "test",
        SUPABASE_URL: "https://example.supabase.co",
        SUPABASE_ANON_KEY: "anon-key",
        WEB_DIR: tmpWebDir,
      });

      const app = await buildApp({
        config: cfg,
        jwtVerifier: async () => ({
          userId: "99999999-9999-4999-8999-999999999999",
          email: "admin@example.com",
          accessToken: "admin-jwt",
        }),
        profileRepo: makeFakeProfileRepo("super_admin"),
        notificationRepo: makeFakeNotificationRepo(),
        fcmService: unconfiguredFcm,
      });

      // Reject non-APK file
      const boundaryBad = "----testboundarybad";
      const badBody = Buffer.concat([
        Buffer.from(
          `--${boundaryBad}\r\nContent-Disposition: form-data; name="version_name"\r\n\r\n1.0.1\r\n` +
            `--${boundaryBad}\r\nContent-Disposition: form-data; name="version_code"\r\n\r\n2\r\n` +
            `--${boundaryBad}\r\nContent-Disposition: form-data; name="file"; filename="bad.txt"\r\nContent-Type: text/plain\r\n\r\nnot-an-apk\r\n` +
            `--${boundaryBad}--\r\n`,
        ),
      ]);
      const badRes = await app.inject({
        method: "POST",
        url: "/api/v1/admin/app-release/upload",
        headers: {
          authorization: "Bearer admin-jwt",
          "content-type": `multipart/form-data; boundary=${boundaryBad}`,
        },
        payload: badBody,
      });
      expect(badRes.statusCode).toBe(422);

      // Upload valid APK (starts with PK\x03\x04)
      const boundaryOk = "----testboundaryok";
      const fakeApkBytes = Buffer.from([0x50, 0x4b, 0x03, 0x04, 0x14, 0x00, 0x00, 0x00, 0x41, 0x42]);
      const okBody = Buffer.concat([
        Buffer.from(
          `--${boundaryOk}\r\nContent-Disposition: form-data; name="version_name"\r\n\r\n1.2.3\r\n` +
            `--${boundaryOk}\r\nContent-Disposition: form-data; name="version_code"\r\n\r\n5\r\n` +
            `--${boundaryOk}\r\nContent-Disposition: form-data; name="release_notes"\r\n\r\nBug fixes\r\n` +
            `--${boundaryOk}\r\nContent-Disposition: form-data; name="file"; filename="app-release.apk"\r\nContent-Type: application/vnd.android.package-archive\r\n\r\n`,
        ),
        fakeApkBytes,
        Buffer.from(`\r\n--${boundaryOk}--\r\n`),
      ]);
      const uploadRes = await app.inject({
        method: "POST",
        url: "/api/v1/admin/app-release/upload",
        headers: {
          authorization: "Bearer admin-jwt",
          "content-type": `multipart/form-data; boundary=${boundaryOk}`,
        },
        payload: okBody,
      });
      expect(uploadRes.statusCode).toBe(201);
      const uploaded = uploadRes.json();
      expect(uploaded.version_name).toBe("1.2.3");
      expect(uploaded.version_code).toBe(5);
      expect(uploaded.download_filename).toBe("cropdoctor-ai-v1.2.3.apk");
      expect(uploaded.size_bytes).toBe(fakeApkBytes.length);

      // Public app-release and download endpoint serve the newly uploaded APK
      const metaRes = await app.inject({ method: "GET", url: "/api/v1/public/app-release" });
      expect(metaRes.statusCode).toBe(200);
      expect(metaRes.json().version_name).toBe("1.2.3");

      const dlRes = await app.inject({ method: "GET", url: "/download/cropdoctor-ai-latest.apk" });
      expect(dlRes.statusCode).toBe(200);
      expect(dlRes.headers["content-disposition"]).toContain("cropdoctor-ai-v1.2.3.apk");
      expect(Buffer.compare(dlRes.rawPayload, fakeApkBytes)).toBe(0);

      await app.close();
    } finally {
      fs.rmSync(tmpWebDir, { recursive: true, force: true });
    }
  });
});
