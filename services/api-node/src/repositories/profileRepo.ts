import { NodeApiConfig } from "../config/env.js";
import { ProfileUpdateInput } from "../schemas/api.js";
import { AppError, NotFoundError, ServiceUnavailableError } from "../utils/errors.js";
import { createServiceStorageClient, createUserSupabaseClient } from "./supabaseClient.js";

export interface ProfileRecord {
  id: string;
  full_name: string;
  phone: string | null;
  preferred_language: string;
  role: string;
  district: string | null;
  state: string | null;
  is_active: boolean;
  android_verified?: boolean;
  android_verified_at?: string | null;
  android_verification_method?: string | null;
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
  markAndroidVerified?(
    userId: string,
    meta?: {
      full_name?: string | null;
      phone?: string | null;
      preferred_language?: string | null;
      method?: string;
    },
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
          "id, full_name, phone, preferred_language, role, district, state, is_active, android_verified, android_verified_at, android_verification_method, created_at, updated_at",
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
        "id, full_name, phone, preferred_language, role, district, state, is_active, android_verified, android_verified_at, android_verification_method, created_at, updated_at",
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

  async markAndroidVerified(
    userId: string,
    meta?: {
      full_name?: string | null;
      phone?: string | null;
      preferred_language?: string | null;
      method?: string;
    },
  ): Promise<ProfileRecord> {
    const sb = createServiceStorageClient(this.cfg);
    const now = new Date().toISOString();
    const { data: existing } = await sb
      .from("profiles")
      .select(
        "id, full_name, phone, preferred_language, role, district, state, is_active, android_verified, android_verified_at, android_verification_method, created_at, updated_at",
      )
      .eq("id", userId)
      .maybeSingle();

    const lang =
      meta?.preferred_language && ["en", "hi", "mr"].includes(meta.preferred_language)
        ? meta.preferred_language
        : "mr";
    const method = meta?.method ?? "email_otp";

    if (existing) {
      const existingRow = existing as ProfileRecord;
      const patch: Record<string, unknown> = {
        android_verified: true,
        android_verified_at: existingRow.android_verified_at ?? now,
        android_verification_method: existingRow.android_verification_method ?? method,
      };
      if (!existingRow.phone && meta?.phone) {
        patch.phone = meta.phone;
      }
      if ((!existingRow.full_name || existingRow.full_name === "Farmer") && meta?.full_name) {
        patch.full_name = meta.full_name.trim();
      }
      const { data: updated, error } = await sb
        .from("profiles")
        .update(patch)
        .eq("id", userId)
        .select(
          "id, full_name, phone, preferred_language, role, district, state, is_active, android_verified, android_verified_at, android_verification_method, created_at, updated_at",
        )
        .single();
      if (error || !updated) {
        throw new AppError(500, "ANDROID_VERIFY_FAILED", "Failed to update Android verification.");
      }
      return updated as ProfileRecord;
    }

    const { data: inserted, error } = await sb
      .from("profiles")
      .insert({
        id: userId,
        full_name: meta?.full_name?.trim() || "Farmer",
        phone: meta?.phone ?? null,
        preferred_language: lang,
        role: "farmer",
        is_active: true,
        android_verified: true,
        android_verified_at: now,
        android_verification_method: method,
      })
      .select(
        "id, full_name, phone, preferred_language, role, district, state, is_active, android_verified, android_verified_at, android_verification_method, created_at, updated_at",
      )
      .single();
    if (error || !inserted) {
      throw new AppError(500, "ANDROID_VERIFY_FAILED", "Failed to initialize verified farmer profile.");
    }
    return inserted as ProfileRecord;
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
