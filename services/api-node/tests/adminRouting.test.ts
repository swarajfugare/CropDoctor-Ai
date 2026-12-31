import { describe, expect, it } from "vitest";
import {
  ADMIN_DASHBOARD_ROUTE,
  buildLoginRedirectUrl,
  isAllowedAdminRoute,
  resolveSafeAdminRedirect,
} from "../../../apps/admin/src/lib/adminRoutes.js";
import { buildApp } from "../src/app.js";
import { loadConfig } from "../src/config/env.js";

const JWT_SECRET = "test-secret-key-at-least-32-chars-long";

describe("Phase 18B Super Admin Login & Route Guard Security", () => {
  it("defaults post-login redirect to /analytics and never / (public website)", () => {
    expect(ADMIN_DASHBOARD_ROUTE).toBe("/analytics");
    expect(resolveSafeAdminRedirect(undefined)).toBe("/analytics");
    expect(resolveSafeAdminRedirect(null)).toBe("/analytics");
    expect(resolveSafeAdminRedirect("")).toBe("/analytics");
    expect(resolveSafeAdminRedirect("/")).toBe("/analytics");
  });

  it("allows valid internal Admin returnTo destinations", () => {
    for (const valid of [
      "/analytics",
      "/farmers",
      "/farmers/farmer-123",
      "/farms",
      "/plots",
      "/crops",
      "/scans",
      "/scans/scan-456?tab=review",
      "/diseases",
      "/advisories",
      "/content",
      "/audit-logs",
      "/settings",
    ]) {
      expect(isAllowedAdminRoute(valid)).toBe(true);
      expect(resolveSafeAdminRedirect(valid)).toBe(valid);
    }
  });

  it("rejects open redirects, public website routes, and /login loops", () => {
    for (const unsafe of [
      "/",
      "/mr",
      "/hi",
      "/en",
      "/login",
      "/admin",
      "https://evil.com/analytics",
      "http://farmer.refixer.in/analytics",
      "//evil.com/analytics",
      "/\\evil.com",
      "/analytics\nLocation: https://evil.com",
    ]) {
      expect(isAllowedAdminRoute(unsafe)).toBe(false);
      expect(resolveSafeAdminRedirect(unsafe)).toBe("/analytics");
    }
  });

  it("preserves safe returnTo when redirecting unauthenticated users to /login", () => {
    expect(buildLoginRedirectUrl("/farmers")).toBe("/login?returnTo=%2Ffarmers");
    expect(buildLoginRedirectUrl("/scans/abc")).toBe("/login?returnTo=%2Fscans%2Fabc");
    expect(buildLoginRedirectUrl("/")).toBe("/login");
    expect(buildLoginRedirectUrl("/login")).toBe("/login");
    expect(buildLoginRedirectUrl("//evil.com")).toBe("/login");
  });

  it("keeps public website, admin routes, and Fastify API cleanly separated", async () => {
    const seen: string[] = [];
    const app = await buildApp({
      config: loadConfig({ NODE_ENV: "test", SUPABASE_JWT_SECRET: JWT_SECRET }),
      nextHandler: (req, res) => {
        seen.push(req.url ?? "");
        res.statusCode = 200;
        res.end(`next:${req.url}`);
      },
    });

    const health = await app.inject({ method: "GET", url: "/api/v1/health" });
    expect(health.statusCode).toBe(200);

    for (const route of ["/", "/mr", "/en", "/login", "/analytics", "/farmers", "/settings"]) {
      const res = await app.inject({ method: "GET", url: route });
      expect(res.statusCode).toBe(200);
    }
    expect(seen).toEqual(["/", "/mr", "/en", "/login", "/analytics", "/farmers", "/settings"]);
  });
});
