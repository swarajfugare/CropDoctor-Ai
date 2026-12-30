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

/**
 * Loads Next.js dynamically from apps/admin/node_modules so Fastify serves the Admin UI
 * in the same Node.js process without duplicating Next/React dependencies in services/api-node.
 */
export async function createNextBridge(cfg: NodeApiConfig): Promise<NextBridge> {
  const adminPkgPath = path.join(cfg.adminDir, "package.json");
  if (!fs.existsSync(adminPkgPath)) {
    throw new Error(`Admin package.json not found at ${adminPkgPath}`);
  }

  const isProd = cfg.nodeEnv === "production";
  const nextBuildDir = path.join(cfg.adminDir, ".next");
  if (isProd && !fs.existsSync(nextBuildDir)) {
    throw new Error(`Next.js production build directory (.next) not found at ${nextBuildDir}`);
  }

  const req = createRequire(adminPkgPath);
  let nextFactory: (opts: { dev: boolean; dir: string }) => {
    prepare: () => Promise<void>;
    getRequestHandler: () => NextRequestHandler;
    close?: () => Promise<void>;
  };

  try {
    nextFactory = req("next") as typeof nextFactory;
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    throw new Error(`Failed to load 'next' from ${cfg.adminDir}/node_modules: ${msg}`);
  }

  const nextApp = nextFactory({
    dev: !isProd,
    dir: cfg.adminDir,
  });

  try {
    await nextApp.prepare();
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    throw new Error(`Next.js prepare() failed in ${cfg.adminDir}: ${msg}`);
  }

  const handle = nextApp.getRequestHandler();

  return {
    handle,
    close: async () => {
      if (typeof nextApp.close === "function") {
        await nextApp.close();
      }
    },
  };
}
