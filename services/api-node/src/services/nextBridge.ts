import fs from "node:fs";
import type { IncomingMessage, ServerResponse } from "node:http";
import { createRequire } from "node:module";
import path from "node:path";
import { NodeApiConfig } from "../config/env.js";

export type NextRequestHandler = (req: IncomingMessage, res: ServerResponse) => Promise<void>;

export interface NextBridge {
  handle: NextRequestHandler;
  close: () => Promise<void>;
}

const ADMIN_PREFIXES = [
  "/login",
  "/analytics",
  "/farmers",
  "/farms",
  "/plots",
  "/crops",
  "/scans",
  "/diseases",
  "/advisories",
  "/content",
  "/contact-messages",
  "/announcements",
  "/notifications",
  "/audit-logs",
  "/settings",
  "/_next",
];

function isAdminPath(pathname: string): boolean {
  return ADMIN_PREFIXES.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}

async function prepareNextApp(dir: string, isProd: boolean) {
  const pkgPath = path.join(dir, "package.json");
  if (!fs.existsSync(pkgPath)) {
    throw new Error(`Next.js package.json not found at ${pkgPath}`);
  }
  const nextBuildDir = path.join(dir, ".next");
  if (isProd && !fs.existsSync(nextBuildDir)) {
    throw new Error(`Next.js production build directory (.next) not found at ${nextBuildDir}`);
  }

  const req = createRequire(pkgPath);
  const nextFactory = req("next") as (opts: { dev: boolean; dir: string }) => {
    prepare: () => Promise<void>;
    getRequestHandler: () => NextRequestHandler;
    close?: () => Promise<void>;
  };

  const nextApp = nextFactory({ dev: !isProd, dir });
  await nextApp.prepare();
  return nextApp;
}

/**
 * Loads apps/admin and (when staged) apps/web in the same Fastify Node.js process:
 *  - `/_web/_next/*` -> apps/web (prefix stripped)
 *  - `/admin` and `/admin/*` -> 302 redirect to `/login` or `/*`
 *  - `/login`, `/farmers*`, `/farms*`, `/plots*`, `/crops*`, `/scans*`, `/diseases*`,
 *    `/advisories*`, `/content*`, `/audit-logs*`, `/settings*`, `/analytics`, `/_next/*` -> apps/admin
 *  - `/`, `/mr*`, `/hi*`, `/en*`, `/sitemap.xml`, `/robots.txt` -> apps/web (falls back to apps/admin if unstaged)
 */
export async function createNextBridge(cfg: NodeApiConfig): Promise<NextBridge> {
  const isProd = cfg.nodeEnv === "production";
  const adminApp = await prepareNextApp(cfg.adminDir, isProd);
  const adminHandle = adminApp.getRequestHandler();

  const canServeWeb =
    cfg.serveWebUi &&
    fs.existsSync(path.join(cfg.webDir, "package.json")) &&
    (!isProd || fs.existsSync(path.join(cfg.webDir, ".next")));

  const webApp = canServeWeb ? await prepareNextApp(cfg.webDir, isProd) : null;
  const webHandle = webApp?.getRequestHandler() ?? null;

  const handle: NextRequestHandler = async (req, res) => {
    const rawUrl = req.url ?? "/";
    const qIdx = rawUrl.indexOf("?");
    const pathname = qIdx >= 0 ? rawUrl.slice(0, qIdx) : rawUrl;
    const query = qIdx >= 0 ? rawUrl.slice(qIdx) : "";

    if (pathname === "/admin" || pathname === "/admin/") {
      res.statusCode = 302;
      res.setHeader("Location", "/login");
      res.end();
      return;
    }
    if (pathname.startsWith("/admin/")) {
      const target = pathname.slice("/admin".length) + query;
      res.statusCode = 302;
      res.setHeader("Location", target || "/login");
      res.end();
      return;
    }

    if (webHandle) {
      if (pathname.startsWith("/_web/")) {
        req.url = rawUrl.slice("/_web".length) || "/";
        return webHandle(req, res);
      }
      if (!isAdminPath(pathname)) {
        return webHandle(req, res);
      }
    }

    return adminHandle(req, res);
  };

  return {
    handle,
    close: async () => {
      if (typeof adminApp.close === "function") await adminApp.close();
      if (webApp && typeof webApp.close === "function") await webApp.close();
    },
  };
}
