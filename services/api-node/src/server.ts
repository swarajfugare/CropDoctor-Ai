import { buildApp } from "./app.js";
import { loadConfig } from "./config/env.js";
import { createNextBridge, NextBridge } from "./services/nextBridge.js";

async function main() {
  const cfg = loadConfig();
  let nextBridge: NextBridge | null = null;
  if (cfg.serveAdminUi) {
    nextBridge = await createNextBridge(cfg);
  }

  const app = await buildApp({
    config: cfg,
    nextHandler: nextBridge?.handle,
  });

  const shutdown = async () => {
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
}

main().catch((err) => {
  console.error("Failed to start Node API server:", err instanceof Error ? err.name : err);
  process.exit(1);
});
