import fs from "node:fs";
import { buildApp } from "./app.js";
import { loadConfig } from "./config/env.js";
import { createNextBridge, NextBridge } from "./services/nextBridge.js";

async function main() {
  const cfg = loadConfig();
  let nextBridge: NextBridge | null = null;

  console.info(
    JSON.stringify({
      event: "server_boot_config",
      node_env: cfg.nodeEnv,
      host: cfg.host,
      port: cfg.port,
      serve_admin_ui: cfg.serveAdminUi,
      admin_dir_present: fs.existsSync(cfg.adminDir),
      cors_origins_count: cfg.corsAllowedOrigins.length,
      supabase_url_configured: Boolean(cfg.supabaseUrl),
      supabase_jwt_configured: Boolean(cfg.supabaseJwtSecret || cfg.supabaseUrl),
    }),
  );

  if (cfg.serveAdminUi) {
    nextBridge = await createNextBridge(cfg);
    console.info(
      JSON.stringify({
        event: "next_bridge_ready",
        mode: cfg.nodeEnv === "production" ? "production" : "development",
      }),
    );
  } else {
    console.info(
      JSON.stringify({
        event: "next_bridge_skipped",
        reason: "SERVE_ADMIN_UI is not true",
      }),
    );
  }

  const app = await buildApp({
    config: cfg,
    nextHandler: nextBridge?.handle,
  });

  let shuttingDown = false;
  const shutdown = async () => {
    if (shuttingDown) return;
    shuttingDown = true;
    try {
      await app.close();
      await nextBridge?.close();
    } finally {
      process.exit(0);
    }
  };
  process.on("SIGINT", () => void shutdown());
  process.on("SIGTERM", () => void shutdown());

  await app.listen({ port: cfg.port, host: cfg.host });
  console.info(
    JSON.stringify({
      event: "server_listening",
      host: cfg.host,
      port: cfg.port,
      mode: cfg.serveAdminUi ? "combined_api_and_admin_ui" : "api_only",
    }),
  );
}

main().catch((err) => {
  const safeDetail = err instanceof Error ? `${err.name}: ${err.message}` : String(err);
  console.error("Failed to start Node API server:", safeDetail);
  process.exit(1);
});
