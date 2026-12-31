import { SignJWT } from "jose";
import { describe, expect, it } from "vitest";
import { buildApp } from "../src/app.js";
import { loadConfig } from "../src/config/env.js";
import { FarmRepository } from "../src/repositories/farmRepo.js";

const SECRET = "test-jwt-secret-must-be-at-least-32-chars-long";

async function signTestJwt(emailVerified: boolean): Promise<string> {
  return new SignJWT({
    sub: "55555555-5555-4555-8555-555555555555",
    email: "unverified@example.test",
    aud: "authenticated",
    user_metadata: { email_verified: emailVerified },
  })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuer("https://example.supabase.co/auth/v1")
    .setExpirationTime("1h")
    .sign(new TextEncoder().encode(SECRET));
}

describe("Backend email verification enforcement", () => {
  it("blocks unverified JWT (403) and allows verified JWT (200) on protected APIs", async () => {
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

    const unverifiedToken = await signTestJwt(false);
    const blocked = await app.inject({
      method: "GET",
      url: "/api/v1/farms",
      headers: { authorization: `Bearer ${unverifiedToken}` },
    });
    expect(blocked.statusCode).toBe(403);
    expect(blocked.json().error.message).toContain("not verified");

    const verifiedToken = await signTestJwt(true);
    const allowed = await app.inject({
      method: "GET",
      url: "/api/v1/farms",
      headers: { authorization: `Bearer ${verifiedToken}` },
    });
    expect(allowed.statusCode).toBe(200);

    await app.close();
  });
});
