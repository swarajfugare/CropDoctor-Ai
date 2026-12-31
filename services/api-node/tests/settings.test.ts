import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { buildApp } from "../src/app.js";
import { loadConfig } from "../src/config/env.js";
import { ProfileRepository } from "../src/repositories/profileRepo.js";

function makeProfileRepo(role: "farmer" | "super_admin"): ProfileRepository {
  return {
    async getById(userId) {
      return {
        id: userId,
        full_name: role === "super_admin" ? "Super Admin" : "Farmer User",
        phone: null,
        preferred_language: "mr",
        role,
        district: "Pune",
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

describe("Super Admin Settings Control Center API", () => {
  it("denies unauthenticated and farmer requests to admin settings", async () => {
    const tmpWebDir = fs.mkdtempSync(path.join(os.tmpdir(), "cropdoctor-settings-auth-"));
    try {
      const app = await buildApp({
        config: loadConfig({
          ...process.env,
          NODE_ENV: "test",
          WEB_DIR: tmpWebDir,
        }),
        jwtVerifier: async () => ({
          userId: "11111111-1111-4111-8111-111111111111",
          email: "farmer@example.com",
          accessToken: "farmer-jwt",
        }),
        profileRepo: makeProfileRepo("farmer"),
      });

      const unauth = await app.inject({ method: "GET", url: "/api/v1/admin/settings" });
      expect(unauth.statusCode).toBe(401);

      const farmerRes = await app.inject({
        method: "GET",
        url: "/api/v1/admin/settings",
        headers: { authorization: "Bearer farmer-jwt" },
      });
      expect(farmerRes.statusCode).toBe(403);

      const farmerPut = await app.inject({
        method: "PUT",
        url: "/api/v1/admin/settings/general",
        headers: { authorization: "Bearer farmer-jwt" },
        payload: { platform_name: "Hacked" },
      });
      expect(farmerPut.statusCode).toBe(403);

      await app.close();
    } finally {
      fs.rmSync(tmpWebDir, { recursive: true, force: true });
    }
  });

  it("persists updates, rejects XSS/invalid values, records history, and enforces runtime rules", async () => {
    const tmpWebDir = fs.mkdtempSync(path.join(os.tmpdir(), "cropdoctor-settings-e2e-"));
    try {
      const cfg = loadConfig({
        ...process.env,
        NODE_ENV: "test",
        WEB_DIR: tmpWebDir,
      });

      const app = await buildApp({
        config: cfg,
        jwtVerifier: async () => ({
          userId: "99999999-9999-4999-8999-999999999999",
          email: "admin@example.com",
          accessToken: "admin-jwt",
        }),
        profileRepo: makeProfileRepo("super_admin"),
      });

      // Read initial settings
      const getRes = await app.inject({
        method: "GET",
        url: "/api/v1/admin/settings",
        headers: { authorization: "Bearer admin-jwt" },
      });
      expect(getRes.statusCode).toBe(200);
      expect(getRes.json().settings.general.platform_name).toBe("CropDoctor AI");

      // Reject XSS payload
      const xssRes = await app.inject({
        method: "PUT",
        url: "/api/v1/admin/settings/general",
        headers: { authorization: "Bearer admin-jwt" },
        payload: { platform_name: "<script>alert(1)</script>" },
      });
      expect(xssRes.statusCode).toBe(422);

      // Reject invalid numeric range
      const badNumRes = await app.inject({
        method: "PUT",
        url: "/api/v1/admin/settings/farmers",
        headers: { authorization: "Bearer admin-jwt" },
        payload: { max_farms_per_farmer: -5 },
      });
      expect(badNumRes.statusCode).toBe(422);

      // Update farmers & ai & maintenance settings
      const updFarmers = await app.inject({
        method: "PUT",
        url: "/api/v1/admin/settings/farmers",
        headers: { authorization: "Bearer admin-jwt" },
        payload: { allow_new_registration: false, max_farms_per_farmer: 10 },
      });
      expect(updFarmers.statusCode).toBe(200);
      expect(updFarmers.json().values.max_farms_per_farmer).toBe(10);

      // Verify persistence in public config
      const pubCfg = await app.inject({ method: "GET", url: "/api/v1/public/config" });
      expect(pubCfg.statusCode).toBe(200);
      expect(pubCfg.json().general.public_registration_enabled).toBe(false);

      // Runtime enforcement: signup blocked when registration disabled
      const signupRes = await app.inject({
        method: "POST",
        url: "/api/v1/web/auth/signup",
        payload: {
          full_name: "Test Farmer",
          email: "newfarmer@example.com",
          mobile_number: "9876543210",
          password: "Password123!",
          preferred_language: "mr",
        },
      });
      expect(signupRes.statusCode).toBe(403);

      // Runtime enforcement: AI scanning disabled -> 503
      const updAi = await app.inject({
        method: "PUT",
        url: "/api/v1/admin/settings/ai",
        headers: { authorization: "Bearer admin-jwt" },
        payload: { ai_scanning_enabled: false },
      });
      expect(updAi.statusCode).toBe(200);

      const scanRes = await app.inject({
        method: "POST",
        url: "/api/v1/scans/analyze",
        headers: { authorization: "Bearer admin-jwt" },
      });
      expect(scanRes.statusCode).toBe(503);

      // Runtime enforcement: Maintenance mode blocks non-admin writes, allows admin settings
      const updMaint = await app.inject({
        method: "PUT",
        url: "/api/v1/admin/settings/maintenance",
        headers: { authorization: "Bearer admin-jwt" },
        payload: { api_maintenance_mode: true, maintenance_message: "Upgrading DB" },
      });
      expect(updMaint.statusCode).toBe(200);

      const farmCreateBlocked = await app.inject({
        method: "POST",
        url: "/api/v1/farms",
        headers: { authorization: "Bearer admin-jwt" },
        payload: { name: "Test Farm" },
      });
      expect(farmCreateBlocked.statusCode).toBe(503);

      // Reset category & verify history
      const resetRes = await app.inject({
        method: "POST",
        url: "/api/v1/admin/settings/maintenance/reset",
        headers: { authorization: "Bearer admin-jwt" },
        payload: {},
      });
      expect(resetRes.statusCode).toBe(200);
      expect(resetRes.json().values.api_maintenance_mode).toBe(false);

      const histRes = await app.inject({
        method: "GET",
        url: "/api/v1/admin/settings/history",
        headers: { authorization: "Bearer admin-jwt" },
      });
      expect(histRes.statusCode).toBe(200);
      expect(histRes.json().items.length).toBeGreaterThanOrEqual(4);

      await app.close();
    } finally {
      fs.rmSync(tmpWebDir, { recursive: true, force: true });
    }
  });
});
