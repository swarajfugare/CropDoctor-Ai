"use strict";

const fs = require("node:fs");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

if (!process.env.SERVE_ADMIN_UI) {
  process.env.SERVE_ADMIN_UI = "true";
}

// Prefer the root-compiled Fastify entry (when Hostinger publishes repository root as nodejs/),
// with explicit fallback to hostinger-output/ if only the staged directory is present.
const candidates = [
  path.resolve(__dirname, "services", "api-node", "dist", "server.js"),
  path.resolve(__dirname, "hostinger-output", "services", "api-node", "dist", "server.js"),
];

const targetPath = candidates.find((p) => fs.existsSync(p));
if (!targetPath) {
  console.error(
    `Hostinger root startup wrapper error: compiled server not found. Checked: ${candidates.join(", ")}`,
  );
  process.exit(1);
}

import(pathToFileURL(targetPath).href).catch((err) => {
  const detail = err instanceof Error ? `${err.name}: ${err.message}` : String(err);
  console.error("Hostinger root startup wrapper failed to start server:", detail);
  process.exit(1);
});
