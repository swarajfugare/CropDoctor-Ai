import { describe, expect, it } from "vitest";
import { buildApp } from "../src/app.js";
import { loadConfig } from "../src/config/env.js";

const JWT_SECRET = "test-secret-key-at-least-32-chars-long";

describe("Phase 7.13 Single-Process Fastify + Next.js Routing", () => {
  it("routes /api/v1/* to Fastify (never Next.js) and delegates UI/static routes to nextHandler", async () => {
    const delegatedUrls: string[] = [];
    const app = await buildApp({
      config: loadConfig({ NODE_ENV: "test", SUPABASE_JWT_SECRET: JWT_SECRET }),
      nextHandler: (req, res) => {
        delegatedUrls.push(req.url ?? "");
        res.statusCode = 200;
        res.setHeader("content-type", "text/html");
        res.end(`<html>Next:${req.url}</html>`);
      },
    });

    // Fastify handles /api/v1/health directly
    const health = await app.inject({ method: "GET", url: "/api/v1/health" });
    expect(health.statusCode).toBe(200);
    expect(health.json().status).toBe("ok");

    // Unknown /api/v1/* route returns Fastify JSON 404, NOT Next.js
    const api404 = await app.inject({ method: "GET", url: "/api/v1/nonexistent" });
    expect(api404.statusCode).toBe(404);
    expect(api404.json().error.code).toBe("NOT_FOUND");
    expect(delegatedUrls).toEqual([]);

    // Next.js UI & static asset paths are delegated to nextHandler
    for (const uiPath of ["/login", "/", "/farmers", "/_next/static/test.js"]) {
      const res = await app.inject({ method: "GET", url: uiPath });
      expect(res.statusCode).toBe(200);
      expect(res.body).toContain(`Next:${uiPath}`);
    }
    expect(delegatedUrls).toEqual(["/login", "/", "/farmers", "/_next/static/test.js"]);
  });
});
