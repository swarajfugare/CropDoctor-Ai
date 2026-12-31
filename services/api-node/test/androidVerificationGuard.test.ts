import { describe, expect, it } from "vitest";
import { buildApp } from "../src/app.js";
import { loadConfig } from "../src/config/env.js";
import { FarmRepository } from "../src/repositories/farmRepo.js";
import { ProfileRecord, ProfileRepository } from "../src/repositories/profileRepo.js";

describe("Independent Android OTP verification guard", () => {
  it("blocks website-confirmed user on Android until android_verified=true while allowing website", async () => {
    let androidVerified = false;
    const makeProfile = (userId: string): ProfileRecord => ({
      id: userId,
      full_name: "Web User",
      phone: "+919876543210",
      preferred_language: "mr",
      role: "farmer",
      district: null,
      state: null,
      is_active: true,
      android_verified: androidVerified,
      android_verified_at: androidVerified ? new Date().toISOString() : null,
      android_verification_method: androidVerified ? "email_otp" : null,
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
        email: "webcreated@example.test",
        accessToken: "valid-jwt",
      }),
      profileRepo: fakeProfileRepo,
      farmRepo: fakeFarmRepo,
    });

    // 1. Website request (no X-CropDoctor-Client: android) succeeds even when android_verified=false
    const webRes = await app.inject({
      method: "GET",
      url: "/api/v1/farms",
      headers: { authorization: "Bearer valid-jwt" },
    });
    expect(webRes.statusCode).toBe(200);

    // 2. Android request when android_verified=false is blocked with 403 ANDROID_OTP_REQUIRED
    const androidBlocked = await app.inject({
      method: "GET",
      url: "/api/v1/farms",
      headers: {
        authorization: "Bearer valid-jwt",
        "x-cropdoctor-client": "android",
      },
    });
    expect(androidBlocked.statusCode).toBe(403);
    expect(androidBlocked.json().error.code).toBe("ANDROID_OTP_REQUIRED");

    // 3. After Android OTP verification sets android_verified=true, Android request succeeds
    androidVerified = true;
    const androidAllowed = await app.inject({
      method: "GET",
      url: "/api/v1/farms",
      headers: {
        authorization: "Bearer valid-jwt",
        "x-cropdoctor-client": "android",
      },
    });
    expect(androidAllowed.statusCode).toBe(200);

    await app.close();
  });
});
