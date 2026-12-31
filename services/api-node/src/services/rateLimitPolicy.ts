import { FastifyRequest } from "fastify";
import { NodeApiConfig } from "../config/env.js";
import { extractBearerToken, JwtVerifier } from "../middleware/auth.js";

export type RateLimitBucket =
  | "auth"
  | "admin_read"
  | "admin_write"
  | "ai_scan"
  | "ai_chat"
  | "ai_localize"
  | "farmer_read"
  | "farmer_write"
  | "public_share"
  | "public_read";

export interface RateLimitPolicy {
  bucket: RateLimitBucket;
  max: number;
}

export function isTrustedProxyIp(ip: string): boolean {
  if (!ip) return false;
  if (ip === "127.0.0.1" || ip === "::1" || ip === "::ffff:127.0.0.1") return true;
  if (ip.startsWith("10.") || ip.startsWith("192.168.")) return true;
  const match172 = ip.match(/^172\.(\d+)\./);
  if (match172) {
    const second = Number(match172[1]);
    return second >= 16 && second <= 31;
  }
  return false;
}

export function resolveTrustedClientIp(req: FastifyRequest, nodeEnv: string): string {
  const socketIp = req.ip || "127.0.0.1";
  if (nodeEnv !== "production" || !isTrustedProxyIp(socketIp)) {
    return socketIp;
  }
  const realIp = req.headers["x-real-ip"];
  if (typeof realIp === "string" && realIp.trim().length > 0) {
    return realIp.trim();
  }
  const fwd = req.headers["x-forwarded-for"];
  if (typeof fwd === "string" && fwd.trim().length > 0) {
    const parts = fwd
      .split(",")
      .map((s) => s.trim())
      .filter((s) => s.length > 0 && !isTrustedProxyIp(s));
    if (parts.length > 0) {
      return parts[parts.length - 1];
    }
  }
  return socketIp;
}

export function classifyApiRateLimit(
  method: string,
  rawUrl: string,
  cfg: NodeApiConfig,
): RateLimitPolicy {
  const pathname = rawUrl.split("?")[0] ?? rawUrl;
  const isRead = method === "GET" || method === "HEAD" || method === "OPTIONS";
  if (cfg.rateLimitPerMinute < 60) {
    const bucket: RateLimitBucket = pathname.startsWith("/api/v1/admin/")
      ? isRead
        ? "admin_read"
        : "admin_write"
      : isRead
        ? "farmer_read"
        : "farmer_write";
    return { bucket, max: cfg.rateLimitPerMinute };
  }
  const scale = Math.max(1, cfg.rateLimitPerMinute / 60);

  if (pathname.startsWith("/api/v1/auth/")) {
    return { bucket: "auth", max: Math.round(60 * scale) };
  }
  if (pathname.startsWith("/api/v1/admin/")) {
    return isRead
      ? { bucket: "admin_read", max: Math.round(300 * scale) }
      : { bucket: "admin_write", max: Math.round(120 * scale) };
  }
  if (pathname === "/api/v1/scans/analyze" && method === "POST") {
    return { bucket: "ai_scan", max: Math.round(30 * scale) };
  }
  if (/^\/api\/v1\/scans\/[^/]+\/chat$/.test(pathname) && method === "POST") {
    return { bucket: "ai_chat", max: Math.round(40 * scale) };
  }
  if (/^\/api\/v1\/scans\/[^/]+$/.test(pathname) && isRead) {
    return { bucket: "ai_localize", max: Math.round(90 * scale) };
  }
  if (pathname.startsWith("/api/v1/public/shared-reports/")) {
    return { bucket: "public_share", max: Math.round(120 * scale) };
  }
  if (pathname.startsWith("/api/v1/public/") || pathname.startsWith("/api/v1/advisories")) {
    return { bucket: "public_read", max: Math.round(240 * scale) };
  }
  return isRead
    ? { bucket: "farmer_read", max: Math.round(300 * scale) }
    : { bucket: "farmer_write", max: Math.round(120 * scale) };
}

export function shouldBypassApiRateLimit(rawUrl: string): boolean {
  const pathname = rawUrl.split("?")[0] ?? rawUrl;
  if (!pathname.startsWith("/api/v1/")) return true;
  if (pathname === "/api/v1/health") return true;
  return false;
}

export function createRateLimitKeyGenerator(verifier: JwtVerifier) {
  const verifiedUserCache = new WeakMap<FastifyRequest, string | null>();

  async function resolveVerifiedUserId(req: FastifyRequest): Promise<string | null> {
    if (verifiedUserCache.has(req)) {
      return verifiedUserCache.get(req) ?? null;
    }
    const authHeader = req.headers.authorization;
    if (!authHeader) {
      verifiedUserCache.set(req, null);
      return null;
    }
    try {
      const token = extractBearerToken(authHeader);
      const user = await verifier(token);
      verifiedUserCache.set(req, user.userId);
      return user.userId;
    } catch {
      verifiedUserCache.set(req, null);
      return null;
    }
  }

  return async function generateKey(req: FastifyRequest, cfg: NodeApiConfig): Promise<string> {
    const policy = classifyApiRateLimit(req.method, req.url, cfg);
    const userId = await resolveVerifiedUserId(req);
    const identity = userId ? `user:${userId}` : `ip:${resolveTrustedClientIp(req, cfg.nodeEnv)}`;
    return `${policy.bucket}:${identity}`;
  };
}
