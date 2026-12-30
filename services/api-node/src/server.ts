import { buildApp } from "./app.js";
import { loadConfig } from "./config/env.js";

async function main() {
  const cfg = loadConfig();
  const app = await buildApp({ config: cfg });
  await app.listen({ port: cfg.port, host: cfg.host });
}

main().catch((err) => {
  console.error("Failed to start Node API server:", err instanceof Error ? err.name : err);
  process.exit(1);
});
