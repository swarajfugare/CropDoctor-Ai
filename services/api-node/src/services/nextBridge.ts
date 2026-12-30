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
  const req = createRequire(adminPkgPath);
  const nextFactory = req("next") as (opts: {
    dev: boolean;
    dir: string;
  }) => {
    prepare: () => Promise<void>;
    getRequestHandler: () => NextRequestHandler;
    close?: () => Promise<void>;
  };

  const nextApp = nextFactory({
    dev: cfg.nodeEnv !== "production",
    dir: cfg.adminDir,
  });
  await nextApp.prepare();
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
