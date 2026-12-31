import { createClient } from "@supabase/supabase-js";
import { FastifyInstance } from "fastify";
import { z } from "zod";
import { NodeApiConfig } from "../config/env.js";
import { AuthenticatedUser } from "../middleware/auth.js";
import { ProfileRepository } from "../repositories/profileRepo.js";
import {
  AppError,
  ServiceUnavailableError,
  UnauthorizedError,
  ValidationError,
} from "../utils/errors.js";

const androidSendOtpSchema = z.object({
  email: z.string().trim().email("Enter a valid email address").max(254),
});

const androidVerifyOtpSchema = z.object({
  email: z.string().trim().email("Enter a valid email address").max(254),
  otp: z.string().trim().regex(/^\d{6}$/, "Enter a valid 6-digit OTP"),
});

export function registerAuthRoutes(
  app: FastifyInstance,
  cfg: NodeApiConfig,
  authenticate: (authHeader: string | undefined) => Promise<AuthenticatedUser>,
  profileRepo: ProfileRepository,
): void {
  const otpHits = new Map<string, number[]>();

  function checkOtpRateLimit(key: string, max: number): void {
    const now = Date.now();
    const cutoff = now - 15 * 60_000;
    const recent = (otpHits.get(key) ?? []).filter((ts) => ts >= cutoff);
    if (recent.length >= max) {
      throw new AppError(429, "RATE_LIMITED", "Too many OTP requests. Please wait a few minutes.");
    }
    recent.push(now);
    otpHits.set(key, recent);
  }

  function anonClient() {
    if (!cfg.supabaseUrl || !cfg.supabaseAnonKey) {
      throw new ServiceUnavailableError("AUTH_NOT_CONFIGURED", "Supabase Auth is not configured.");
    }
    return createClient(cfg.supabaseUrl, cfg.supabaseAnonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }

  app.get("/api/v1/auth/me", async (request) => {
    const user = await authenticate(request.headers.authorization);
    const profile = await profileRepo.getById(user.userId, user.accessToken);
    if (!profile) {
      return {
        user_id: user.userId,
        email: user.email,
        role: "farmer",
        is_active: true,
        preferred_language: "en",
        full_name: null,
        phone: null,
        district: null,
        state: null,
        android_verified: false,
        profile_exists: false,
      };
    }
    return {
      user_id: user.userId,
      email: user.email,
      role: profile.role,
      is_active: profile.is_active,
      preferred_language: profile.preferred_language,
      full_name: profile.full_name,
      phone: profile.phone,
      district: profile.district,
      state: profile.state,
      android_verified: Boolean(profile.android_verified),
      profile_exists: true,
    };
  });

  app.post("/api/v1/auth/android/send-otp", async (request) => {
    const parsed = androidSendOtpSchema.safeParse(request.body);
    if (!parsed.success) {
      throw new ValidationError("Enter a valid email address.");
    }
    const email = parsed.data.email.trim().toLowerCase();
    checkOtpRateLimit(`android_otp:${request.ip || "unknown"}:${email}`, 8);

    const anon = anonClient();
    // Try signup resend first (for unconfirmed Android accounts), then signInWithOtp(shouldCreateUser=false)
    // which sends a 6-digit OTP even if the account was already confirmed via the Website.
    const resendRes = await anon.auth.resend({ type: "signup", email });
    if (resendRes.error) {
      await anon.auth.signInWithOtp({
        email,
        options: { shouldCreateUser: false },
      });
    }

    return {
      status: "ok",
      message: "If an account exists for this email, a 6-digit verification code has been sent.",
    };
  });

  app.post("/api/v1/auth/android/verify-otp", async (request) => {
    const parsed = androidVerifyOtpSchema.safeParse(request.body);
    if (!parsed.success) {
      throw new ValidationError("Enter a valid email and 6-digit verification code.");
    }
    const email = parsed.data.email.trim().toLowerCase();
    const otp = parsed.data.otp.trim();
    checkOtpRateLimit(`android_verify:${request.ip || "unknown"}:${email}`, 12);

    const anon = anonClient();
    let verifyData = (await anon.auth.verifyOtp({ email, token: otp, type: "signup" })).data;
    if (!verifyData?.session || !verifyData?.user) {
      const emailVerify = await anon.auth.verifyOtp({ email, token: otp, type: "email" });
      if (emailVerify.error || !emailVerify.data?.session || !emailVerify.data?.user) {
        throw new UnauthorizedError("Invalid or expired 6-digit verification code.");
      }
      verifyData = emailVerify.data;
    }

    const session = verifyData.session!;
    const user = verifyData.user!;
    const meta = (user.user_metadata ?? {}) as Record<string, unknown>;
    if (!profileRepo.markAndroidVerified) {
      throw new AppError(500, "PROFILE_REPO_UNSUPPORTED", "Android verification persistence unavailable.");
    }
    const profile = await profileRepo.markAndroidVerified(user.id, {
      full_name: typeof meta.full_name === "string" ? meta.full_name : null,
      phone: typeof meta.phone === "string" ? meta.phone : null,
      preferred_language:
        typeof meta.preferred_language === "string" ? meta.preferred_language : null,
      method: "email_otp",
    });

    return {
      access_token: session.access_token,
      refresh_token: session.refresh_token,
      expires_in: session.expires_in ?? 3600,
      user: {
        id: user.id,
        email: user.email ?? email,
        email_confirmed_at: user.email_confirmed_at ?? new Date().toISOString(),
      },
      profile,
      android_verified: true,
    };
  });
}
