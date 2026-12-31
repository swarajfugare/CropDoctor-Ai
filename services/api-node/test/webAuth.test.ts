import { describe, expect, it } from "vitest";
import { buildApp } from "../src/app.js";
import { loadConfig } from "../src/config/env.js";
import { ProfileRecord, ProfileRepository } from "../src/repositories/profileRepo.js";
import { WebAuthService } from "../src/routes/webAuth.js";
import { ConflictError, ForbiddenError, UnauthorizedError } from "../src/utils/errors.js";

describe("Website password authentication routes (no OTP on web)", () => {
  it("allows direct web signup, login, duplicate rejection, and wrong-password rejection", async () => {
    const users = new Map<string, { id: string; password: string; confirmed: boolean }>();
    let storedProfile: ProfileRecord | null = null;

    const fakeProfileRepo: ProfileRepository = {
      async getById(userId) {
        return storedProfile?.id === userId ? storedProfile : null;
      },
      async upsertForNewUser(userId, _token, updates) {
        const now = new Date().toISOString();
        storedProfile = {
          id: userId,
          full_name: updates.full_name,
          phone: updates.phone ?? null,
          preferred_language: updates.preferred_language ?? "mr",
          role: "farmer",
          district: null,
          state: null,
          is_active: true,
          created_at: now,
          updated_at: now,
        };
        return storedProfile;
      },
      async update() {
        throw new Error("not used");
      },
    };

    const fakeWebAuth: WebAuthService = {
      async createVerifiedWebUser(input) {
        if (users.has(input.email)) {
          throw new ConflictError(
            "An account may already exist for this email. Please sign in or recover your account.",
          );
        }
        const id = "66666666-6666-4666-8666-666666666666";
        users.set(input.email, { id, password: input.password, confirmed: true });
        return {
          user_id: id,
          email: input.email,
          access_token: "web-access-token",
          refresh_token: "web-refresh-token",
          expires_in: 3600,
        };
      },
      async signInWithPassword(email, password) {
        const u = users.get(email);
        if (!u || u.password !== password) {
          throw new UnauthorizedError("Invalid email or password. Please try again.");
        }
        if (!u.confirmed) {
          throw new ForbiddenError("Requires OTP verification");
        }
        return {
          user_id: u.id,
          email,
          access_token: "web-access-token-2",
          refresh_token: "web-refresh-token-2",
          expires_in: 3600,
        };
      },
      async sendPasswordReset() {},
      async refreshSession() {
        return {
          user_id: "66666666-6666-4666-8666-666666666666",
          email: "webfarmer@example.test",
          access_token: "web-access-token-3",
          refresh_token: "web-refresh-token-3",
          expires_in: 3600,
        };
      },
    };

    const app = await buildApp({
      config: loadConfig({
        ...process.env,
        NODE_ENV: "test",
        SUPABASE_URL: "https://example.supabase.co",
        SUPABASE_ANON_KEY: "anon-key",
      }),
      profileRepo: fakeProfileRepo,
      webAuthService: fakeWebAuth,
    });

    // 1. Invalid mobile rejected
    const badPhoneRes = await app.inject({
      method: "POST",
      url: "/api/v1/web/auth/signup",
      payload: {
        full_name: "Web Farmer",
        email: "webfarmer@example.test",
        mobile_number: "12345",
        password: "Password123",
        preferred_language: "mr",
      },
    });
    expect(badPhoneRes.statusCode).toBe(422);

    // 2. Valid web signup completes immediately without OTP
    const signupRes = await app.inject({
      method: "POST",
      url: "/api/v1/web/auth/signup",
      payload: {
        full_name: "Web Farmer",
        email: "WebFarmer@example.test",
        mobile_number: "9876543210",
        password: "Password123",
        preferred_language: "mr",
      },
    });
    expect(signupRes.statusCode).toBe(201);
    const signupJson = signupRes.json();
    expect(signupJson.access_token).toBe("web-access-token");
    expect(signupJson.profile.phone).toBe("+919876543210");

    // 3. Duplicate signup is rejected with 409
    const dupRes = await app.inject({
      method: "POST",
      url: "/api/v1/web/auth/signup",
      payload: {
        full_name: "Web Farmer",
        email: "webfarmer@example.test",
        mobile_number: "9876543210",
        password: "Password123",
        preferred_language: "mr",
      },
    });
    expect(dupRes.statusCode).toBe(409);

    // 4. Wrong password rejected with 401
    const badLoginRes = await app.inject({
      method: "POST",
      url: "/api/v1/web/auth/login",
      payload: { email: "webfarmer@example.test", password: "WrongPassword" },
    });
    expect(badLoginRes.statusCode).toBe(401);

    // 5. Valid password login succeeds directly without OTP
    const loginRes = await app.inject({
      method: "POST",
      url: "/api/v1/web/auth/login",
      payload: { email: "webfarmer@example.test", password: "Password123" },
    });
    expect(loginRes.statusCode).toBe(200);
    expect(loginRes.json().access_token).toBe("web-access-token-2");

    // 6. Forgot password returns generic 200
    const forgotRes = await app.inject({
      method: "POST",
      url: "/api/v1/web/auth/forgot-password",
      payload: { email: "webfarmer@example.test" },
    });
    expect(forgotRes.statusCode).toBe(200);

    await app.close();
  });
});
