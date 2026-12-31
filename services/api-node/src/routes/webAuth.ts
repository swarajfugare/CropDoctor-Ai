import { createClient } from "@supabase/supabase-js";
import { FastifyInstance } from "fastify";
import { z } from "zod";
import { NodeApiConfig } from "../config/env.js";
import { SettingsService } from "../services/settingsService.js";
import { ProfileRepository } from "../repositories/profileRepo.js";
import { createServiceStorageClient } from "../repositories/supabaseClient.js";
import {
  AppError,
  ConflictError,
  ForbiddenError,
  ServiceUnavailableError,
  UnauthorizedError,
  ValidationError,
} from "../utils/errors.js";

function normalizeIndianOrE164Phone(raw: string): string | null {
  const cleaned = raw.trim().replace(/[\s\-().]/g, "");
  if (!cleaned) return null;
  const digits = cleaned.replace(/^\+/, "");
  if (!/^\d+$/.test(digits)) return null;

  let tenDigit: string | null = null;
  if (cleaned.startsWith("+91") && digits.length === 12) {
    tenDigit = digits.slice(2);
  } else if (!cleaned.startsWith("+") && digits.length === 12 && digits.startsWith("91")) {
    tenDigit = digits.slice(2);
  } else if (!cleaned.startsWith("+") && digits.length === 11 && digits.startsWith("0")) {
    tenDigit = digits.slice(1);
  } else if (!cleaned.startsWith("+") && digits.length === 10) {
    tenDigit = digits;
  }

  if (tenDigit) {
    return /^[6-9]\d{9}$/.test(tenDigit) ? `+91${tenDigit}` : null;
  }
  if (cleaned.startsWith("+") && digits.length >= 10 && digits.length <= 15) {
    return `+${digits}`;
  }
  return null;
}

const webSignupSchema = z.object({
  full_name: z.string().trim().min(1, "Full name is required").max(160),
  email: z.string().trim().email("Enter a valid email address").max(254),
  mobile_number: z.string().trim().min(10, "Mobile number is required").max(20),
  password: z.string().min(6, "Password must be at least 6 characters").max(128),
  preferred_language: z.enum(["mr", "hi", "en"]).default("mr"),
});

const webLoginSchema = z.object({
  email: z.string().trim().email("Enter a valid email address").max(254),
  password: z.string().min(1, "Password is required").max(128),
});

const webForgotSchema = z.object({
  email: z.string().trim().email("Enter a valid email address").max(254),
});

const webRefreshSchema = z.object({
  refresh_token: z.string().trim().min(10).max(4096),
});

export interface WebAuthService {
  createVerifiedWebUser(input: {
    full_name: string;
    email: string;
    phone: string;
    password: string;
    preferred_language: "mr" | "hi" | "en";
  }): Promise<{
    user_id: string;
    email: string;
    access_token: string;
    refresh_token: string;
    expires_in: number;
  }>;
  signInWithPassword(
    email: string,
    password: string,
  ): Promise<{
    user_id: string;
    email: string;
    access_token: string;
    refresh_token: string;
    expires_in: number;
  }>;
  sendPasswordReset(email: string): Promise<void>;
  refreshSession(refreshToken: string): Promise<{
    user_id: string;
    email: string | null;
    access_token: string;
    refresh_token: string;
    expires_in: number;
  }>;
}

export class SupabaseWebAuthService implements WebAuthService {
  constructor(private readonly cfg: NodeApiConfig) {}

  private anonClient() {
    if (!this.cfg.supabaseUrl || !this.cfg.supabaseAnonKey) {
      throw new ServiceUnavailableError("AUTH_NOT_CONFIGURED", "Supabase Auth is not configured.");
    }
    return createClient(this.cfg.supabaseUrl, this.cfg.supabaseAnonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }

  async createVerifiedWebUser(input: {
    full_name: string;
    email: string;
    phone: string;
    password: string;
    preferred_language: "mr" | "hi" | "en";
  }) {
    const admin = createServiceStorageClient(this.cfg);
    const { data: created, error: createErr } = await admin.auth.admin.createUser({
      email: input.email,
      password: input.password,
      email_confirm: true,
      user_metadata: {
        full_name: input.full_name,
        phone: input.phone,
        preferred_language: input.preferred_language,
        signup_channel: "web",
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

    const anon = this.anonClient();
    const { data: signedIn, error: signInErr } = await anon.auth.signInWithPassword({
      email: input.email,
      password: input.password,
    });

    if (signInErr || !signedIn.session) {
      throw new AppError(
        500,
        "SESSION_INIT_FAILED",
        "Account created, but automatic sign-in failed. Please sign in.",
      );
    }

    return {
      user_id: created.user.id,
      email: created.user.email ?? input.email,
      access_token: signedIn.session.access_token,
      refresh_token: signedIn.session.refresh_token,
      expires_in: signedIn.session.expires_in ?? 3600,
    };
  }

  async signInWithPassword(email: string, password: string) {
    const anon = this.anonClient();
    const { data, error } = await anon.auth.signInWithPassword({ email, password });
    if (error || !data.session || !data.user) {
      const msg = (error?.message ?? "").toLowerCase();
      if (msg.includes("not confirmed")) {
        throw new ForbiddenError(
          "This account was created via Android and requires email OTP verification in the app, or reset your password.",
        );
      }
      throw new UnauthorizedError("Invalid email or password. Please try again.");
    }
    return {
      user_id: data.user.id,
      email: data.user.email ?? email,
      access_token: data.session.access_token,
      refresh_token: data.session.refresh_token,
      expires_in: data.session.expires_in ?? 3600,
    };
  }

  async sendPasswordReset(email: string): Promise<void> {
    const anon = this.anonClient();
    await anon.auth.resetPasswordForEmail(email);
  }

  async refreshSession(refreshToken: string) {
    const anon = this.anonClient();
    const { data, error } = await anon.auth.refreshSession({ refresh_token: refreshToken });
    if (error || !data.session || !data.user) {
      throw new UnauthorizedError("Session expired. Please sign in again.");
    }
    return {
      user_id: data.user.id,
      email: data.user.email ?? null,
      access_token: data.session.access_token,
      refresh_token: data.session.refresh_token,
      expires_in: data.session.expires_in ?? 3600,
    };
  }
}

export function registerWebAuthRoutes(
  app: FastifyInstance,
  cfg: NodeApiConfig,
  profileRepo: ProfileRepository,
  webAuthService: WebAuthService = new SupabaseWebAuthService(cfg),
  settingsService?: SettingsService,
): void {
  const authHits = new Map<string, number[]>();

  function checkAuthRateLimit(ip: string, max: number): void {
    const now = Date.now();
    const cutoff = now - 15 * 60_000;
    const recent = (authHits.get(ip) ?? []).filter((ts) => ts >= cutoff);
    if (recent.length >= max) {
      throw new AppError(429, "RATE_LIMITED", "Too many authentication attempts. Please wait.");
    }
    recent.push(now);
    authHits.set(ip, recent);
  }

  app.post("/api/v1/web/auth/signup", async (request, reply) => {
    checkAuthRateLimit(`signup:${request.ip || "unknown"}`, 15);
    if (settingsService) {
      const effective = await settingsService.getEffectiveSettings();
      if (!effective.general.public_registration_enabled || !effective.farmers.allow_new_registration) {
        throw new AppError(403, "REGISTRATION_DISABLED", "New farmer registration is currently paused.");
      }
    }
    const parsed = webSignupSchema.safeParse(request.body);
    if (!parsed.success) {
      throw new ValidationError("Request validation failed", parsed.error.flatten());
    }

    const normalizedEmail = parsed.data.email.trim().toLowerCase();
    const normalizedPhone = normalizeIndianOrE164Phone(parsed.data.mobile_number);
    if (!normalizedPhone) {
      throw new ValidationError("Enter a valid 10-digit Indian mobile number.");
    }

    const session = await webAuthService.createVerifiedWebUser({
      full_name: parsed.data.full_name.trim(),
      email: normalizedEmail,
      phone: normalizedPhone,
      password: parsed.data.password,
      preferred_language: parsed.data.preferred_language,
    });

    const profile = await profileRepo.upsertForNewUser(session.user_id, session.access_token, {
      full_name: parsed.data.full_name.trim(),
      phone: normalizedPhone,
      preferred_language: parsed.data.preferred_language,
    });

    return reply.code(201).send({
      ...session,
      profile,
    });
  });

  app.post("/api/v1/web/auth/login", async (request) => {
    checkAuthRateLimit(`login:${request.ip || "unknown"}`, 25);
    const parsed = webLoginSchema.safeParse(request.body);
    if (!parsed.success) {
      throw new ValidationError("Enter a valid email and password.");
    }

    const normalizedEmail = parsed.data.email.trim().toLowerCase();
    const session = await webAuthService.signInWithPassword(normalizedEmail, parsed.data.password);

    const profile = await profileRepo.getById(session.user_id, session.access_token);
    if (profile && !profile.is_active) {
      throw new ForbiddenError("Account is inactive or suspended");
    }

    return {
      ...session,
      profile,
    };
  });

  app.post("/api/v1/web/auth/forgot-password", async (request) => {
    checkAuthRateLimit(`forgot:${request.ip || "unknown"}`, 10);
    const parsed = webForgotSchema.safeParse(request.body);
    if (!parsed.success) {
      throw new ValidationError("Enter a valid email address.");
    }
    try {
      await webAuthService.sendPasswordReset(parsed.data.email.trim().toLowerCase());
    } catch {
      // Anti-enumeration: always return generic success message
    }
    return {
      status: "ok",
      message: "If an account exists for this email, a password reset email has been sent.",
    };
  });

  app.post("/api/v1/web/auth/refresh", async (request) => {
    const parsed = webRefreshSchema.safeParse(request.body);
    if (!parsed.success) {
      throw new ValidationError("Invalid refresh token.");
    }
    return webAuthService.refreshSession(parsed.data.refresh_token);
  });
}
