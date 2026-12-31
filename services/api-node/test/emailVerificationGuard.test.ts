import { SignJWT } from "jose";
import { describe, expect, it } from "vitest";
import { buildApp } from "../src/app.js";
import { loadConfig } from "../src/config/env.js";
import { FarmRepository } from "../src/repositories/farmRepo.js";

const SECRET = "test-jwt-secret-must-be-at-least-32-chars-long";

async function signTestJwt(userId: string): Promise<string> {
  return new SignJWT({
    sub: userId,
    email: "farmer@example.test",
    aud: "authenticated",
  })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuer("https://example.supabase.co/auth/v1")
    .setExpirationTime("1h")
    .sign(new TextEncoder().encode(SECRET));
}

describe("Verification-free API authentication", () => {
  it("rejects unauthenticated requests (401) and allows valid JWT without OTP blockers (200)", async () => {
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
        SUPABASE_JWT_SECRET: SECRET,
      }),
      farmRepo: fakeFarmRepo,
    });

    const missingAuth = await app.inject({ method: "GET", url: "/api/v1/farms" });
    expect(missingAuth.statusCode).toBe(401);

    const token = await signTestJwt("55555555-5555-4555-8555-555555555555");
    const allowed = await app.inject({
      method: "GET",
      url: "/api/v1/farms",
      headers: {
        authorization: `Bearer ${token}`,
        "x-cropdoctor-client": "android",
      },
    });
    expect(allowed.statusCode).toBe(200);

    await app.close();
  });
});
