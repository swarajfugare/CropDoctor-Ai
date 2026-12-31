import { NodeApiConfig } from "../config/env.js";
import { ProfileUpdateInput } from "../schemas/api.js";
import { AppError, NotFoundError, ServiceUnavailableError } from "../utils/errors.js";
import { createUserSupabaseClient } from "./supabaseClient.js";

export interface ProfileRecord {
  id: string;
  full_name: string;
  phone: string | null;
  preferred_language: string;
  role: string;
  district: string | null;
  state: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface ProfileRepository {
  getById(userId: string, accessToken: string): Promise<ProfileRecord | null>;
  upsertForNewUser(
    userId: string,
    accessToken: string,
    updates: ProfileUpdateInput & { full_name: string },
  ): Promise<ProfileRecord>;
  update(
    userId: string,
    accessToken: string,
    updates: ProfileUpdateInput,
  ): Promise<ProfileRecord>;
}

export class SupabaseProfileRepository implements ProfileRepository {
  constructor(private readonly cfg: NodeApiConfig) {}

  async getById(userId: string, accessToken: string): Promise<ProfileRecord | null> {
    const sb = createUserSupabaseClient(this.cfg, accessToken);
    let data: unknown;
    let error: { message: string; code?: string } | null = null;
    try {
      const res = await sb
        .from("profiles")
        .select(
          "id, full_name, phone, preferred_language, role, district, state, is_active, created_at, updated_at",
        )
        .eq("id", userId)
        .maybeSingle();
      data = res.data;
      error = res.error;
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Network error";
      throw new ServiceUnavailableError(
        "SUPABASE_UNAVAILABLE",
        `Unable to reach profile service: ${msg}`,
      );
    }
    if (error) {
      if (
        error.message.toLowerCase().includes("fetch failed") ||
        error.message.toLowerCase().includes("network")
      ) {
        throw new ServiceUnavailableError(
          "SUPABASE_UNAVAILABLE",
          "Profile database service is temporarily unavailable.",
        );
      }
      throw new AppError(
        500,
        "PROFILE_LOOKUP_FAILED",
        `Profile lookup failed${error.code ? ` (${error.code})` : ""}`,
      );
    }
    return (data as ProfileRecord | null) ?? null;
  }

  async upsertForNewUser(
    userId: string,
    accessToken: string,
    updates: ProfileUpdateInput & { full_name: string },
  ): Promise<ProfileRecord> {
    const sb = createUserSupabaseClient(this.cfg, accessToken);
    const { data, error } = await sb
      .from("profiles")
      .upsert(
        {
          id: userId,
          full_name: updates.full_name.trim(),
          phone: updates.phone ?? null,
          preferred_language: updates.preferred_language ?? "en",
          district: updates.district ?? null,
          state: updates.state ?? null,
          role: "farmer",
          is_active: true,
        },
        { onConflict: "id" },
      )
      .select(
        "id, full_name, phone, preferred_language, role, district, state, is_active, created_at, updated_at",
      )
      .single();
    if (error || !data) {
      throw new AppError(
        500,
        "PROFILE_UPSERT_FAILED",
        `Failed to initialize profile${error?.code ? ` (${error.code})` : ""}`,
      );
    }
    return data as ProfileRecord;
  }

  async update(
    userId: string,
    accessToken: string,
    updates: ProfileUpdateInput,
  ): Promise<ProfileRecord> {
    const sb = createUserSupabaseClient(this.cfg, accessToken);
    const { data, error } = await sb
      .from("profiles")
      .update(updates)
      .eq("id", userId)
      .select(
        "id, full_name, phone, preferred_language, role, district, state, is_active, created_at, updated_at",
      )
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!data) throw new NotFoundError("Profile");
    return data as ProfileRecord;
  }
}
