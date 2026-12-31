import path from "node:path";
import { fileURLToPath } from "node:url";

export interface NodeApiConfig {
  nodeEnv: string;
  port: number;
  host: string;
  logLevel: string;
  appName: string;
  appVersion: string;
  supabaseUrl: string;
  supabaseAnonKey: string;
  supabaseJwtSecret: string;
  supabaseServiceRoleKey: string;
  corsAllowedOrigins: string[];
  rateLimitPerMinute: number;
  maxUploadSizeBytes: number;
  geminiApiKey: string;
  geminiModel: string;
  aiConfidenceThreshold: number;
  geminiTimeoutMs: number;
  supabaseStorageBucketScans: string;
  signedUrlExpiresSeconds: number;
  smtpHost: string;
  smtpPort: number;
  smtpUsername: string;
  smtpPassword: string;
  smtpUseTls: boolean;
  smtpFromEmail: string;
  contactAdminEmail: string;
  contactRateLimitMax: number;
  contactRateLimitWindowMs: number;
  serveAdminUi: boolean;
  adminDir: string;
  serveWebUi: boolean;
  webDir: string;
  openMeteoBaseUrl: string;
  fcmProjectId: string;
  googleApplicationCredentials: string;
  fcmServiceAccountJson: string;
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): NodeApiConfig {
  const nodeEnv = (env.NODE_ENV ?? "development").trim();
  const rawCors = (
    env.CORS_ALLOWED_ORIGINS ?? "http://localhost:3000,http://localhost:3001,http://localhost:3002"
  )
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  if (nodeEnv === "production") {
    for (const origin of rawCors) {
      if (origin === "*" || !origin.toLowerCase().startsWith("https://")) {
        throw new Error(
          "Production CORS_ALLOWED_ORIGINS must use explicit HTTPS origins (no '*').",
        );
      }
    }
  }

  const maxUploadMb = Math.min(20, Math.max(1, Number(env.MAX_UPLOAD_SIZE_MB ?? "5") || 5));

  return {
    nodeEnv,
    port: Number(env.PORT ?? "8001") || 8001,
    host: (env.HOST || "0.0.0.0").trim(),
    logLevel: (env.LOG_LEVEL ?? "info").trim(),
    appName: (env.APP_NAME ?? "CropDoctor AI Node API").trim(),
    appVersion: (env.APP_VERSION ?? "0.1.0").trim(),
    supabaseUrl: (env.SUPABASE_URL ?? "").trim().replace(/\/$/, ""),
    supabaseAnonKey: (env.SUPABASE_ANON_KEY ?? "").trim(),
    supabaseJwtSecret: (env.SUPABASE_JWT_SECRET ?? "").trim(),
    supabaseServiceRoleKey: (env.SUPABASE_SERVICE_ROLE_KEY ?? "").trim(),
    corsAllowedOrigins: rawCors,
    rateLimitPerMinute: Math.max(1, Number(env.RATE_LIMIT_PER_MINUTE ?? "60") || 60),
    maxUploadSizeBytes: maxUploadMb * 1024 * 1024,
    geminiApiKey: (env.GEMINI_API_KEY ?? "").trim(),
    geminiModel: (env.GEMINI_MODEL ?? "gemini-3.5-flash-lite").trim(),
    aiConfidenceThreshold: Math.min(
      1,
      Math.max(0, Number(env.AI_CONFIDENCE_THRESHOLD ?? "0.70") || 0.7),
    ),
    geminiTimeoutMs: Math.max(1000, Number(env.GEMINI_TIMEOUT_MS ?? "15000") || 15000),
    supabaseStorageBucketScans: (env.SUPABASE_STORAGE_BUCKET_SCANS ?? "crop-scans-private").trim(),
    signedUrlExpiresSeconds: Math.max(60, Number(env.SIGNED_URL_EXPIRES_SECONDS ?? "900") || 900),
    smtpHost: (env.SMTP_HOST ?? "").trim(),
    smtpPort: Number(env.SMTP_PORT ?? "587") || 587,
    smtpUsername: (env.SMTP_USERNAME ?? "").trim(),
    smtpPassword: (env.SMTP_PASSWORD ?? "").trim(),
    smtpUseTls: (env.SMTP_USE_TLS ?? "true").trim().toLowerCase() !== "false",
    smtpFromEmail: (env.SMTP_FROM_EMAIL ?? "").trim(),
    contactAdminEmail: (env.CONTACT_ADMIN_EMAIL ?? "").trim(),
    contactRateLimitMax: Math.max(1, Number(env.CONTACT_RATE_LIMIT_MAX ?? "5") || 5),
    contactRateLimitWindowMs: Math.max(
      1000,
      Number(env.CONTACT_RATE_LIMIT_WINDOW_MS ?? "900000") || 900000,
    ),
    serveAdminUi: (env.SERVE_ADMIN_UI ?? "false").trim().toLowerCase() === "true",
    adminDir:
      (env.ADMIN_DIR ?? "").trim() ||
      path.resolve(fileURLToPath(new URL("../../../../apps/admin", import.meta.url))),
    serveWebUi: (env.SERVE_WEB_UI ?? "true").trim().toLowerCase() !== "false",
    webDir:
      (env.WEB_DIR ?? "").trim() ||
      path.resolve(fileURLToPath(new URL("../../../../apps/web", import.meta.url))),
    openMeteoBaseUrl: (env.OPEN_METEO_BASE_URL ?? "https://api.open-meteo.com/v1")
      .trim()
      .replace(/\/$/, ""),
    fcmProjectId: (env.FCM_PROJECT_ID ?? "").trim(),
    googleApplicationCredentials: (env.GOOGLE_APPLICATION_CREDENTIALS ?? "").trim(),
    fcmServiceAccountJson: (env.FCM_SERVICE_ACCOUNT_JSON ?? "").trim(),
  };
}
