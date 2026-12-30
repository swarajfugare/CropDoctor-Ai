import { NodeApiConfig } from "../config/env.js";
import { ProfileUpdateInput } from "../schemas/api.js";
import { NotFoundError } from "../utils/errors.js";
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
    const { data, error } = await sb
      .from("profiles")
      .select(
        "id, full_name, phone, preferred_language, role, district, state, is_active, created_at, updated_at",
      )
      .eq("id", userId)
      .maybeSingle();
    if (error) throw new Error(error.message);
    return (data as ProfileRecord | null) ?? null;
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
