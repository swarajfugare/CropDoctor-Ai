import { describe, expect, it } from "vitest";
import {
  clearAdminQueryCache,
  fetchAdminQuery,
  getAdminQueryCacheStats,
  getCachedAdminQuery,
  invalidateAdminQueries,
} from "../../../apps/admin/src/lib/adminQueryCache.js";
import { buildApp } from "../src/app.js";
import { loadConfig } from "../src/config/env.js";

const JWT_SECRET = "test-secret-key-at-least-32-chars-long";

describe("Phase 18C Smart Caching & Cache-Control Headers", () => {
  it("deduplicates concurrent in-flight admin queries and serves cache hits", async () => {
    clearAdminQueryCache();
    let calls = 0;
    const fetcher = async () => {
      calls += 1;
      await new Promise((r) => setTimeout(r, 15));
      return { total_farmers: 42 };
    };

    const [a, b] = await Promise.all([
      fetchAdminQuery("admin:overview", fetcher, { staleTimeMs: 30_000 }),
      fetchAdminQuery("admin:overview", fetcher, { staleTimeMs: 30_000 }),
    ]);
    expect(a.total_farmers).toBe(42);
    expect(b.total_farmers).toBe(42);
    expect(calls).toBe(1);

    // Subsequent call within staleTimeMs hits cache
    const c = await fetchAdminQuery("admin:overview", fetcher, { staleTimeMs: 30_000 });
    expect(c.total_farmers).toBe(42);
    expect(calls).toBe(1);
    expect(getAdminQueryCacheStats().entries).toBe(1);
  });

  it("invalidates affected queries on mutation and clears all on logout", async () => {
    clearAdminQueryCache();
    await fetchAdminQuery("admin:farmers:1", async () => ({ items: ["a"] }), { staleTimeMs: 30_000 });
    await fetchAdminQuery("admin:farms:1", async () => ({ items: ["f"] }), { staleTimeMs: 30_000 });

    invalidateAdminQueries("admin:farmers");
    expect(getCachedAdminQuery("admin:farmers:1")).toBeNull();
    expect(getCachedAdminQuery("admin:farms:1")).not.toBeNull();

    clearAdminQueryCache();
    expect(getCachedAdminQuery("admin:farms:1")).toBeNull();
    expect(getAdminQueryCacheStats().entries).toBe(0);
  });

  it("never caches failed responses", async () => {
    clearAdminQueryCache();
    await expect(
      fetchAdminQuery("admin:fail", async () => {
        throw new Error("UNAUTHORIZED");
      }),
    ).rejects.toThrow("UNAUTHORIZED");
    expect(getCachedAdminQuery("admin:fail")).toBeNull();
  });

  it("sets public Cache-Control on public GET routes and private no-store on authenticated routes", async () => {
    const app = await buildApp({
      config: loadConfig({ NODE_ENV: "test", SUPABASE_JWT_SECRET: JWT_SECRET }),
      publicRepo: {
        listPublishedDiseases: async () => ({ total: 0, limit: 20, offset: 0, items: [] }),
        getPublishedDiseaseById: async () => null,
        listPublishedBlogs: async () => ({ total: 0, limit: 12, offset: 0, items: [] }),
        getPublishedBlogBySlug: async () => null,
      },
    });

    const pubDiseases = await app.inject({ method: "GET", url: "/api/v1/public/diseases?language=mr" });
    expect(pubDiseases.statusCode).toBe(200);
    expect(pubDiseases.headers["cache-control"]).toBe("public, max-age=300, stale-while-revalidate=600");

    const pubBlogs = await app.inject({ method: "GET", url: "/api/v1/public/blogs?language=mr" });
    expect(pubBlogs.statusCode).toBe(200);
    expect(pubBlogs.headers["cache-control"]).toBe("public, max-age=300, stale-while-revalidate=600");

    const privHealth = await app.inject({ method: "GET", url: "/api/v1/health" });
    expect(privHealth.headers["cache-control"]).toBe("private, no-store");
  });
});
