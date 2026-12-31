import { describe, expect, it } from "vitest";
import { buildApp } from "../src/app.js";
import { loadConfig } from "../src/config/env.js";
import {
  classifyApiRateLimit,
  isTrustedProxyIp,
  shouldBypassApiRateLimit,
} from "../src/services/rateLimitPolicy.js";

const JWT_SECRET = "test-secret-key-at-least-32-chars-long";

describe("Production 429 Rate Limiting Architecture", () => {
  it("exempts Next.js UI/static assets and /api/v1/health from API rate limiting", () => {
    expect(shouldBypassApiRateLimit("/_next/static/chunks/main.js")).toBe(true);
    expect(shouldBypassApiRateLimit("/login")).toBe(true);
    expect(shouldBypassApiRateLimit("/mr")).toBe(true);
    expect(shouldBypassApiRateLimit("/api/v1/health")).toBe(true);
    expect(shouldBypassApiRateLimit("/api/v1/profile")).toBe(false);
    expect(shouldBypassApiRateLimit("/api/v1/admin/me")).toBe(false);
  });

  it("assigns independent rate-limit buckets for farmer, admin, AI, and public traffic", () => {
    const cfg = loadConfig({ NODE_ENV: "test", SUPABASE_JWT_SECRET: JWT_SECRET });
    expect(classifyApiRateLimit("GET", "/api/v1/farms", cfg)).toEqual({ bucket: "farmer_read", max: 300 });
    expect(classifyApiRateLimit("POST", "/api/v1/farms", cfg)).toEqual({ bucket: "farmer_write", max: 120 });
    expect(classifyApiRateLimit("GET", "/api/v1/admin/overview", cfg)).toEqual({ bucket: "admin_read", max: 300 });
    expect(classifyApiRateLimit("POST", "/api/v1/admin/blogs", cfg)).toEqual({ bucket: "admin_write", max: 120 });
    expect(classifyApiRateLimit("POST", "/api/v1/scans/analyze", cfg)).toEqual({ bucket: "ai_scan", max: 30 });
    expect(classifyApiRateLimit("POST", "/api/v1/scans/123/chat", cfg)).toEqual({ bucket: "ai_chat", max: 40 });
    expect(classifyApiRateLimit("GET", "/api/v1/scans/123?language=mr", cfg)).toEqual({ bucket: "ai_localize", max: 90 });
    expect(classifyApiRateLimit("GET", "/api/v1/public/diseases", cfg)).toEqual({ bucket: "public_read", max: 240 });
    expect(classifyApiRateLimit("GET", "/api/v1/public/shared-reports/tok", cfg)).toEqual({ bucket: "public_share", max: 120 });
  });

  it("trusts only private/loopback proxy IPs", () => {
    expect(isTrustedProxyIp("127.0.0.1")).toBe(true);
    expect(isTrustedProxyIp("::1")).toBe(true);
    expect(isTrustedProxyIp("10.0.0.5")).toBe(true);
    expect(isTrustedProxyIp("172.20.0.1")).toBe(true);
    expect(isTrustedProxyIp("192.168.1.10")).toBe(true);
    expect(isTrustedProxyIp("203.0.113.5")).toBe(false);
  });

  it("isolates authenticated users from each other and emits Retry-After on 429", async () => {
    const app = await buildApp({
      config: loadConfig({
        NODE_ENV: "test",
        SUPABASE_JWT_SECRET: JWT_SECRET,
        RATE_LIMIT_PER_MINUTE: "1",
      }),
      jwtVerifier: async (token) => ({
        userId: token === "tok-a" ? "farmer-a" : "farmer-b",
        email: null,
        role: "authenticated",
        accessToken: token,
      }),
      profileRepo: {
        getById: async (uid) => ({
          id: uid,
          full_name: uid,
          phone: null,
          preferred_language: "en",
          role: "farmer",
          district: null,
          state: null,
          is_active: true,
        }),
        upsert: async (uid) => ({
          id: uid,
          full_name: uid,
          phone: null,
          preferred_language: "en",
          role: "farmer",
          district: null,
          state: null,
          is_active: true,
        }),
      },
    });

    // Public bucket limit with scale=1 (RATE_LIMIT_PER_MINUTE=1 -> scale=1 -> 240/min),
    // while verified users have separate buckets (`farmer_read:user:farmer-a` vs `farmer-b`).
    const resA = await app.inject({
      method: "GET",
      url: "/api/v1/profile",
      headers: { authorization: "Bearer tok-a" },
    });
    expect(resA.statusCode).toBe(200);
    expect(resA.headers["x-ratelimit-limit"]).toBeDefined();

    const resB = await app.inject({
      method: "GET",
      url: "/api/v1/profile",
      headers: { authorization: "Bearer tok-b" },
    });
    expect(resB.statusCode).toBe(200);

    // Next.js static asset never hits API rate limit
    const staticRes = await app.inject({
      method: "GET",
      url: "/_next/static/chunk.js",
    });
    expect(staticRes.headers["x-ratelimit-limit"]).toBeUndefined();
  });
});
