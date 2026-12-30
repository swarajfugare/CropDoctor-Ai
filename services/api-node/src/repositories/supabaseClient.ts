import { createClient, SupabaseClient } from "@supabase/supabase-js";
import { NodeApiConfig } from "../config/env.js";
import { ServiceUnavailableError } from "../utils/errors.js";

/**
 * User-scoped Supabase client forwarding the caller's verified JWT.
 * All RLS policies on profiles, farms, plots, crops, etc. remain enforced.
 */
export function createUserSupabaseClient(
  cfg: NodeApiConfig,
  accessToken: string,
): SupabaseClient {
  if (!cfg.supabaseUrl || !cfg.supabaseAnonKey) {
    throw new ServiceUnavailableError(
      "SUPABASE_NOT_CONFIGURED",
      "Supabase client configuration is missing.",
    );
  }
  return createClient(cfg.supabaseUrl, cfg.supabaseAnonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: `Bearer ${accessToken}` } },
  });
}

/**
 * Isolated server-only service-role client for trusted private storage signed URLs ONLY.
 * NEVER use this client to bypass RLS for farmer CRUD operations.
 */
export function createServiceStorageClient(cfg: NodeApiConfig): SupabaseClient {
  if (!cfg.supabaseUrl || !cfg.supabaseServiceRoleKey) {
    throw new ServiceUnavailableError(
      "STORAGE_NOT_CONFIGURED",
      "Private storage service credentials are not configured.",
    );
  }
  return createClient(cfg.supabaseUrl, cfg.supabaseServiceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
