import fs from "node:fs";
import path from "node:path";

const rootDir = process.cwd();
const adminNextDir = path.join(rootDir, "apps", "admin", ".next");
const rootNextDir = path.join(rootDir, ".next");
const serverEntry = path.join(rootDir, "services", "api-node", "dist", "server.js");

if (!fs.existsSync(adminNextDir)) {
  console.error("ERROR: Expected Next.js build output missing at apps/admin/.next");
  process.exit(1);
}
if (!fs.existsSync(serverEntry)) {
  console.error("ERROR: Expected Fastify build output missing at services/api-node/dist/server.js");
  process.exit(1);
}

fs.rmSync(rootNextDir, { recursive: true, force: true });
fs.cpSync(adminNextDir, rootNextDir, { recursive: true });
console.log("Prepared root .next output directory for Hostinger (preserving apps/admin/.next and services/api-node/dist).");
