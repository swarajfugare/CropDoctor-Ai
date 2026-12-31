import { decodeProtectedHeader, jwtVerify } from "jose";
import { NodeApiConfig } from "../config/env.js";
import {
  ForbiddenError,
  ServiceUnavailableError,
  UnauthorizedError,
} from "../utils/errors.js";

export interface AuthenticatedUser {
  userId: string;
  email: string | null;
  accessToken: string;
}

export type JwtVerifier = (token: string) => Promise<AuthenticatedUser>;

/**
 * Mirrors FastAPI `app/core/security.py`:
 * - HS256 tokens verify locally using SUPABASE_JWT_SECRET (checking exp & iss when set).
 * - Asymmetric tokens (ES256 / kid present) verify remotely via Supabase Auth `/auth/v1/user`.
 */
export function createSupabaseJwtVerifier(cfg: NodeApiConfig): JwtVerifier {
  return async (token: string): Promise<AuthenticatedUser> => {
    let alg = "";
    try {
      const header = decodeProtectedHeader(token);
      alg = (header.alg ?? "").toUpperCase();
    } catch {
      throw new UnauthorizedError("Invalid authentication token");
    }

    if (alg === "HS256" && cfg.supabaseJwtSecret) {
      try {
        const secret = new TextEncoder().encode(cfg.supabaseJwtSecret);
        const options = cfg.supabaseUrl
          ? { issuer: `${cfg.supabaseUrl}/auth/v1`, audience: "authenticated" }
          : { audience: "authenticated" };
        const { payload } = await jwtVerify(token, secret, options);
        const sub = typeof payload.sub === "string" ? payload.sub : null;
        if (!sub) throw new UnauthorizedError("Token missing subject claim");
        const userMeta =
          payload.user_metadata && typeof payload.user_metadata === "object"
            ? (payload.user_metadata as Record<string, unknown>)
            : null;
        if (userMeta && userMeta.email_verified === false) {
          throw new ForbiddenError("Your email is not verified yet.");
        }
        return {
          userId: sub,
          email: typeof payload.email === "string" ? payload.email : null,
          accessToken: token,
        };
      } catch (err) {
        if (err instanceof UnauthorizedError || err instanceof ForbiddenError) throw err;
        throw new UnauthorizedError("Invalid or expired authentication token");
      }
    }

    if (!cfg.supabaseUrl || !cfg.supabaseAnonKey) {
      throw new ServiceUnavailableError(
        "AUTH_NOT_CONFIGURED",
        "Supabase authentication is not configured.",
      );
    }

    let res: Response;
    try {
      res = await fetch(`${cfg.supabaseUrl}/auth/v1/user`, {
        headers: {
          apikey: cfg.supabaseAnonKey,
          Authorization: `Bearer ${token}`,
        },
        signal: AbortSignal.timeout(10_000),
      });
    } catch {
      throw new ServiceUnavailableError(
        "AUTH_SERVICE_UNAVAILABLE",
        "Authentication service is temporarily unavailable.",
      );
    }
    if (res.status >= 500) {
      throw new ServiceUnavailableError(
        "AUTH_SERVICE_UNAVAILABLE",
        "Authentication service returned an upstream error.",
      );
    }
    if (!res.ok) {
      throw new UnauthorizedError("Invalid or expired authentication token");
    }
    let data: { id?: string; email?: string | null; email_confirmed_at?: string | null };
    try {
      data = (await res.json()) as {
        id?: string;
        email?: string | null;
        email_confirmed_at?: string | null;
      };
    } catch {
      throw new ServiceUnavailableError(
        "AUTH_SERVICE_UNAVAILABLE",
        "Authentication service returned an invalid response.",
      );
    }
    if (!data.id) {
      throw new UnauthorizedError("Authentication response missing user ID");
    }
    if (!data.email_confirmed_at) {
      throw new ForbiddenError("Your email is not verified yet.");
    }
    return {
      userId: data.id,
      email: data.email ?? null,
      accessToken: token,
    };
  };
}

export function extractBearerToken(authHeader: string | undefined): string {
  if (!authHeader) throw new UnauthorizedError("Missing Authorization header");
  const [scheme, token] = authHeader.split(/\s+/, 2);
  if (scheme?.toLowerCase() !== "bearer" || !token) {
    throw new UnauthorizedError("Invalid Authorization header format");
  }
  return token;
}

export function ensureSuperAdmin(role: string, isActive: boolean): void {
  if (!isActive) {
    throw new ForbiddenError("Account is inactive or suspended");
  }
  if (role !== "super_admin") {
    throw new ForbiddenError("Super Admin privileges are required");
  }
}
