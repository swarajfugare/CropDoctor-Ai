import { describe, expect, it } from "vitest";
import { buildApp } from "../src/app.js";
import { loadConfig } from "../src/config/env.js";
import { FarmRepository } from "../src/repositories/farmRepo.js";
import { ProfileRecord, ProfileRepository } from "../src/repositories/profileRepo.js";

describe("Verification-free Android API access", () => {
  it("allows authenticated Android requests without requiring android_verified OTP", async () => {
    const makeProfile = (userId: string): ProfileRecord => ({
      id: userId,
      full_name: "Farmer",
      phone: "+919876543210",
      preferred_language: "mr",
      role: "farmer",
      district: null,
      state: null,
      is_active: true,
      android_verified: false,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    });

    const fakeProfileRepo: ProfileRepository = {
      async getById(userId) {
        return makeProfile(userId);
      },
      async upsertForNewUser(userId) {
        return makeProfile(userId);
      },
      async update(userId) {
        return makeProfile(userId);
      },
    };

    const fakeFarmRepo: FarmRepository = {
      async listByOwner() {
        return [];
      },
      async getById() {
        return null;
      },
      async create() {
        throw new Error("not used");
      },
      async update() {
        throw new Error("not used");
      },
      async softDelete() {
        return false;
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
        userId: "77777777-7777-4777-8777-777777777777",
        email: "farmer@example.test",
        accessToken: "valid-jwt",
      }),
      profileRepo: fakeProfileRepo,
      farmRepo: fakeFarmRepo,
    });

    const androidRes = await app.inject({
      method: "GET",
      url: "/api/v1/farms",
      headers: {
        authorization: "Bearer valid-jwt",
        "x-cropdoctor-client": "android",
      },
    });
    expect(androidRes.statusCode).toBe(200);

    await app.close();
  });
});
