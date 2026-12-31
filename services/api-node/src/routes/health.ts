import { FastifyInstance } from "fastify";
import { NodeApiConfig } from "../config/env.js";

export function registerHealthRoutes(app: FastifyInstance, cfg: NodeApiConfig): void {
  const healthPayload = () => {
    const dbConfigured = Boolean(cfg.supabaseUrl && cfg.supabaseAnonKey);
    const authConfigured = Boolean(cfg.supabaseJwtSecret || (cfg.supabaseUrl && cfg.supabaseAnonKey));
    const geminiConfigured = Boolean(cfg.geminiApiKey);
    return {
      status: "ok",
      service: cfg.appName,
      version: cfg.appVersion,
      environment: cfg.nodeEnv,
      database: dbConfigured ? "configured" : "not_configured",
      supabase_auth: authConfigured ? "configured" : "not_configured",
      ai_model: geminiConfigured ? "ready" : "not_loaded",
      model_version: geminiConfigured ? `gemini:${cfg.geminiModel}` : null,
    };
  };

  app.get("/api/v1/health", async () => healthPayload());
  app.get("/health", async () => healthPayload());
}
