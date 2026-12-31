import { describe, expect, it } from "vitest";
import { buildApp } from "../src/app.js";
import { loadConfig } from "../src/config/env.js";
import { ProfileRecord, ProfileRepository } from "../src/repositories/profileRepo.js";

describe("PUT /api/v1/profile idempotent initialization", () => {
  it("creates farmer profile on first PUT when missing and updates when existing", async () => {
    let stored: ProfileRecord | null = null;
    const repo: ProfileRepository = {
      async getById() {
        return stored;
      },
      async upsertForNewUser(userId, _token, updates) {
        const now = new Date().toISOString();
        stored = {
          id: userId,
          full_name: updates.full_name,
          phone: updates.phone ?? null,
          preferred_language: updates.preferred_language ?? "en",
          role: "farmer",
          district: updates.district ?? null,
          state: updates.state ?? null,
          is_active: true,
          created_at: now,
          updated_at: now,
        };
        return stored;
      },
      async update(_userId, _token, updates) {
        if (!stored) throw new Error("missing");
        stored = {
          ...stored,
          full_name: updates.full_name ?? stored.full_name,
          phone: updates.phone !== undefined ? updates.phone : stored.phone,
          preferred_language: updates.preferred_language ?? stored.preferred_language,
        };
        return stored;
      },
    };

    const app = await buildApp({
      config: loadConfig({
        ...process.env,
        NODE_ENV: "test",
        SUPABASE_URL: "https://example.supabase.co",
        SUPABASE_ANON_KEY: "anon-key",
      }),
      jwtVerifier: async () => ({
        userId: "44444444-4444-4444-8444-444444444444",
        email: "newfarmer@example.com",
        accessToken: "fake-jwt",
      }),
      profileRepo: repo,
    });

    // Missing full_name on initial creation is rejected
    const badRes = await app.inject({
      method: "PUT",
      url: "/api/v1/profile",
      headers: { authorization: "Bearer fake-jwt" },
      payload: { phone: "+919876543210" },
    });
    expect(badRes.statusCode).toBe(422);

    // Valid initial profile completion succeeds
    const initRes = await app.inject({
      method: "PUT",
      url: "/api/v1/profile",
      headers: { authorization: "Bearer fake-jwt" },
      payload: {
        full_name: "Suresh Kulkarni",
        phone: "+919876543210",
        preferred_language: "mr",
      },
    });
    expect(initRes.statusCode).toBe(200);
    expect(initRes.json().role).toBe("farmer");
    expect(initRes.json().phone).toBe("+919876543210");

    // Subsequent PUT updates cleanly without duplicate rows
    const updateRes = await app.inject({
      method: "PUT",
      url: "/api/v1/profile",
      headers: { authorization: "Bearer fake-jwt" },
      payload: { district: "Pune" },
    });
    expect(updateRes.statusCode).toBe(200);

    await app.close();
  });
});
