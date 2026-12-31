import fs from "node:fs";
import path from "node:path";

const rootDir = process.cwd();
const outDir = path.join(rootDir, "hostinger-output");
const adminSrcDir = path.join(rootDir, "apps", "admin");
const webSrcDir = path.join(rootDir, "apps", "web");
const apiSrcDir = path.join(rootDir, "services", "api-node");

const PRUNE_DEV_PACKAGES = new Set([
  "typescript",
  "eslint",
  "@eslint",
  "@typescript-eslint",
  "vitest",
  "@vitest",
  "tsx",
  "@types",
]);

function copyFiltered(src, dest, isNodeModules = false) {
  fs.cpSync(src, dest, {
    recursive: true,
    dereference: true,
    filter: (itemPath) => {
      const base = path.basename(itemPath);
      if (base === ".git" || base.startsWith(".env") || base === ".cache") return false;
      if (itemPath === path.join(adminSrcDir, ".next", "cache")) return false;
      if (itemPath === path.join(webSrcDir, ".next", "cache")) return false;
      if (base.endsWith(".map")) return false;
      if (isNodeModules) {
        const rel = path.relative(src, itemPath);
        const topSegment = rel.split(path.sep)[0];
        if (topSegment && PRUNE_DEV_PACKAGES.has(topSegment)) return false;
      }
      return true;
    },
  });
}

// 1. Clean only generated hostinger-output (and legacy root .next if present)
fs.rmSync(outDir, { recursive: true, force: true });
fs.rmSync(path.join(rootDir, ".next"), { recursive: true, force: true });

// 2. Verify build outputs exist before staging
const requiredInputs = [
  path.join(apiSrcDir, "dist", "server.js"),
  path.join(apiSrcDir, "node_modules"),
  path.join(apiSrcDir, "package.json"),
  path.join(adminSrcDir, ".next"),
  path.join(adminSrcDir, "node_modules"),
  path.join(adminSrcDir, "package.json"),
  path.join(webSrcDir, ".next"),
  path.join(webSrcDir, "node_modules"),
  path.join(webSrcDir, "package.json"),
];
for (const p of requiredInputs) {
  if (!fs.existsSync(p)) {
    console.error(`ERROR: Required build artifact missing: ${path.relative(rootDir, p)}`);
    process.exit(1);
  }
}

// 3. Stage Fastify API runtime
const outApiDir = path.join(outDir, "services", "api-node");
fs.mkdirSync(outApiDir, { recursive: true });
fs.copyFileSync(path.join(apiSrcDir, "package.json"), path.join(outApiDir, "package.json"));
copyFiltered(path.join(apiSrcDir, "dist"), path.join(outApiDir, "dist"));
copyFiltered(path.join(apiSrcDir, "node_modules"), path.join(outApiDir, "node_modules"), true);

// 4. Stage Next.js Admin runtime
const outAdminDir = path.join(outDir, "apps", "admin");
fs.mkdirSync(outAdminDir, { recursive: true });
fs.copyFileSync(path.join(adminSrcDir, "package.json"), path.join(outAdminDir, "package.json"));
for (const cfgFile of ["next.config.mjs", "next.config.ts"]) {
  if (fs.existsSync(path.join(adminSrcDir, cfgFile))) {
    fs.copyFileSync(path.join(adminSrcDir, cfgFile), path.join(outAdminDir, cfgFile));
  }
}
if (fs.existsSync(path.join(adminSrcDir, "public"))) {
  copyFiltered(path.join(adminSrcDir, "public"), path.join(outAdminDir, "public"));
}
copyFiltered(path.join(adminSrcDir, ".next"), path.join(outAdminDir, ".next"));
copyFiltered(path.join(adminSrcDir, "node_modules"), path.join(outAdminDir, "node_modules"), true);

// 4b. Stage Next.js Public Website runtime
const outWebDir = path.join(outDir, "apps", "web");
fs.mkdirSync(outWebDir, { recursive: true });
fs.copyFileSync(path.join(webSrcDir, "package.json"), path.join(outWebDir, "package.json"));
for (const cfgFile of ["next.config.mjs", "next.config.ts"]) {
  if (fs.existsSync(path.join(webSrcDir, cfgFile))) {
    fs.copyFileSync(path.join(webSrcDir, cfgFile), path.join(outWebDir, cfgFile));
  }
}
if (fs.existsSync(path.join(webSrcDir, "public"))) {
  copyFiltered(path.join(webSrcDir, "public"), path.join(outWebDir, "public"));
}
copyFiltered(path.join(webSrcDir, ".next"), path.join(outWebDir, ".next"));
copyFiltered(path.join(webSrcDir, "node_modules"), path.join(outWebDir, "node_modules"), true);

// 5. Write Hostinger root CommonJS startup wrapper (hostinger-output/server.js)
// Hostinger's LiteSpeed Node.js launcher (lsnode.js) looks for server.js at the published root.
const rootServerWrapper = `"use strict";

const fs = require("node:fs");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

if (!process.env.SERVE_ADMIN_UI) {
  process.env.SERVE_ADMIN_UI = "true";
}

const targetPath = path.resolve(__dirname, "services", "api-node", "dist", "server.js");
if (!fs.existsSync(targetPath)) {
  console.error(\`Hostinger startup wrapper error: target entry file not found at \${targetPath}\`);
  process.exit(1);
}

import(pathToFileURL(targetPath).href).catch((err) => {
  const detail = err instanceof Error ? \`\${err.name}: \${err.message}\` : String(err);
  console.error("Hostinger startup wrapper failed to start server:", detail);
  process.exit(1);
});
`;
fs.writeFileSync(path.join(outDir, "server.js"), rootServerWrapper);

// 6. Write staged root package.json
const stagedPkg = {
  name: "cropdoctor-ai-hostinger-runtime",
  version: "1.0.0",
  private: true,
  main: "server.js",
  engines: { node: ">=20.0.0" },
  scripts: {
    start: "SERVE_ADMIN_UI=true node server.js",
  },
};
fs.writeFileSync(path.join(outDir, "package.json"), JSON.stringify(stagedPkg, null, 2) + "\n");

// 7. Validate final staged directory structure and root wrapper
const requiredRootPaths = [
  "server.js",
  "services/api-node/dist/server.js",
  "apps/admin/.next/BUILD_ID",
];
for (const rel of requiredRootPaths) {
  const full = path.join(rootDir, rel);
  if (!fs.existsSync(full)) {
    console.error(`ERROR: Repository root missing required runtime path: ${rel}`);
    process.exit(1);
  }
}

const requiredOutputs = [
  "server.js",
  "package.json",
  "services/api-node/package.json",
  "services/api-node/dist/server.js",
  "services/api-node/node_modules",
  "apps/admin/package.json",
  "apps/admin/.next",
  "apps/admin/.next/BUILD_ID",
  "apps/admin/.next/required-server-files.json",
  "apps/admin/node_modules",
];
for (const rel of requiredOutputs) {
  const full = path.join(outDir, rel);
  if (!fs.existsSync(full)) {
    console.error(`ERROR: Staged output missing required path: hostinger-output/${rel}`);
    process.exit(1);
  }
}

console.log("Successfully staged complete runtime into hostinger-output/ for custom Node.js deployment.");
