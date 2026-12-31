import { createClient } from "@supabase/supabase-js";
import { FastifyInstance } from "fastify";
import { z } from "zod";
import { NodeApiConfig } from "../config/env.js";
import { AuthenticatedUser } from "../middleware/auth.js";
import { ProfileRepository } from "../repositories/profileRepo.js";
import { createServiceStorageClient } from "../repositories/supabaseClient.js";
import {
  AppError,
  ConflictError,
  ServiceUnavailableError,
  ValidationError,
} from "../utils/errors.js";

function normalizePhone(raw: string): string | null {
  const cleaned = raw.trim().replace(/[\s\-().]/g, "");
  if (!cleaned) return null;
  const digits = cleaned.replace(/^\+/, "");
  if (!/^\d+$/.test(digits)) return null;
  let tenDigit: string | null = null;
  if (cleaned.startsWith("+91") && digits.length === 12) tenDigit = digits.slice(2);
  else if (!cleaned.startsWith("+") && digits.length === 12 && digits.startsWith("91")) tenDigit = digits.slice(2);
  else if (!cleaned.startsWith("+") && digits.length === 11 && digits.startsWith("0")) tenDigit = digits.slice(1);
  else if (!cleaned.startsWith("+") && digits.length === 10) tenDigit = digits;
  if (tenDigit) return /^[6-9]\d{9}$/.test(tenDigit) ? `+91${tenDigit}` : null;
  if (cleaned.startsWith("+") && digits.length >= 10 && digits.length <= 15) return `+${digits}`;
  return null;
}

const directSignupSchema = z.object({
  full_name: z.string().trim().min(1, "Full name is required").max(160),
  email: z.string().trim().email("Enter a valid email address").max(254),
  mobile_number: z.string().trim().min(10, "Mobile number is required").max(20),
  password: z.string().min(6, "Password must be at least 6 characters").max(128),
  preferred_language: z.enum(["mr", "hi", "en"]).default("mr"),
});

export function registerAuthRoutes(
  app: FastifyInstance,
  cfg: NodeApiConfig,
  authenticate: (authHeader: string | undefined) => Promise<AuthenticatedUser>,
  profileRepo: ProfileRepository,
): void {
  const signupHits = new Map<string, number[]>();

  function checkSignupRateLimit(key: string): void {
    const now = Date.now();
    const cutoff = now - 15 * 60_000;
    const recent = (signupHits.get(key) ?? []).filter((ts) => ts >= cutoff);
    if (recent.length >= 15) {
      throw new AppError(429, "RATE_LIMITED", "Too many signup attempts. Please wait a few minutes.");
    }
    recent.push(now);
    signupHits.set(key, recent);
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
        android_verified: true,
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
      android_verified: true,
      profile_exists: true,
    };
  });

  // Verification-free direct signup: auto-confirms email and initializes farmer profile immediately.
  app.post("/api/v1/auth/signup", async (request, reply) => {
    checkSignupRateLimit(`signup:${request.ip || "unknown"}`);
    const parsed = directSignupSchema.safeParse(request.body);
    if (!parsed.success) {
      throw new ValidationError("Request validation failed", parsed.error.flatten());
    }
    const email = parsed.data.email.trim().toLowerCase();
    const phone = normalizePhone(parsed.data.mobile_number);
    if (!phone) {
      throw new ValidationError("Enter a valid 10-digit mobile number.");
    }

    const admin = createServiceStorageClient(cfg);
    const { data: created, error: createErr } = await admin.auth.admin.createUser({
      email,
      password: parsed.data.password,
      email_confirm: true,
      user_metadata: {
        full_name: parsed.data.full_name.trim(),
        phone,
        preferred_language: parsed.data.preferred_language,
        signup_channel: "android",
      },
    });

    if (createErr) {
      const msg = createErr.message.toLowerCase();
      if (
        msg.includes("already") ||
        msg.includes("exists") ||
        msg.includes("registered") ||
        createErr.status === 422
      ) {
        throw new ConflictError(
          "An account may already exist for this email. Please sign in or recover your account.",
        );
      }
      throw new AppError(400, "SIGNUP_FAILED", createErr.message);
    }

    if (!created.user?.id) {
      throw new AppError(500, "SIGNUP_FAILED", "Account creation returned no user ID.");
    }

    const anon = anonClient();
    const { data: signedIn, error: signInErr } = await anon.auth.signInWithPassword({
      email,
      password: parsed.data.password,
    });
    if (signInErr || !signedIn.session) {
      throw new AppError(500, "SESSION_INIT_FAILED", "Account created, please sign in.");
    }

    const profile = await profileRepo.upsertForNewUser(
      created.user.id,
      signedIn.session.access_token,
      {
        full_name: parsed.data.full_name.trim(),
        phone,
        preferred_language: parsed.data.preferred_language,
      },
    );

    return reply.code(201).send({
      user_id: created.user.id,
      email: created.user.email ?? email,
      access_token: signedIn.session.access_token,
      refresh_token: signedIn.session.refresh_token,
      expires_in: signedIn.session.expires_in ?? 3600,
      profile,
    });
  });
}
