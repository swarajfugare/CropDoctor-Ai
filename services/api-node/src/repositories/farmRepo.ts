import { NodeApiConfig } from "../config/env.js";
import { FarmCreateInput, FarmUpdateInput } from "../schemas/api.js";
import { NotFoundError, throwSupabaseDbError } from "../utils/errors.js";
import { createUserSupabaseClient } from "./supabaseClient.js";

export interface FarmRecord {
  id: string;
  owner_id: string;
  name: string;
  village: string | null;
  district: string | null;
  state: string | null;
  approximate_location: string | null;
  area: number | string | null;
  area_unit: string;
  deleted_at?: string | null;
  created_at: string;
  updated_at: string;
}

export interface FarmRepository {
  listByOwner(ownerId: string, accessToken: string): Promise<FarmRecord[]>;
  getByIdAndOwner(
    farmId: string,
    ownerId: string,
    accessToken: string,
  ): Promise<FarmRecord | null>;
  create(ownerId: string, accessToken: string, input: FarmCreateInput): Promise<FarmRecord>;
  update(
    farmId: string,
    ownerId: string,
    accessToken: string,
    updates: FarmUpdateInput,
  ): Promise<FarmRecord>;
  softDelete(farmId: string, ownerId: string, accessToken: string): Promise<void>;
}

const FARM_COLS =
  "id, owner_id, name, village, district, state, approximate_location, area, area_unit, created_at, updated_at";

export class SupabaseFarmRepository implements FarmRepository {
  constructor(private readonly cfg: NodeApiConfig) {}

  async listByOwner(ownerId: string, accessToken: string): Promise<FarmRecord[]> {
    const sb = createUserSupabaseClient(this.cfg, accessToken);
    const { data, error } = await sb
      .from("farms")
      .select(FARM_COLS)
      .eq("owner_id", ownerId)
      .is("deleted_at", null)
      .order("created_at", { ascending: false });
    if (error) throwSupabaseDbError("farms", "select", error);
    return (data as FarmRecord[]) ?? [];
  }

  async getByIdAndOwner(
    farmId: string,
    ownerId: string,
    accessToken: string,
  ): Promise<FarmRecord | null> {
    const sb = createUserSupabaseClient(this.cfg, accessToken);
    const { data, error } = await sb
      .from("farms")
      .select(FARM_COLS)
      .eq("id", farmId)
      .eq("owner_id", ownerId)
      .is("deleted_at", null)
      .maybeSingle();
    if (error) throwSupabaseDbError("farms", "select", error);
    return (data as FarmRecord | null) ?? null;
  }

  async create(
    ownerId: string,
    accessToken: string,
    input: FarmCreateInput,
  ): Promise<FarmRecord> {
    const sb = createUserSupabaseClient(this.cfg, accessToken);
    // owner_id is ALWAYS derived from verified JWT — never from client payload.
    const { data, error } = await sb
      .from("farms")
      .insert({ ...input, owner_id: ownerId })
      .select(FARM_COLS)
      .single();
    if (error) throwSupabaseDbError("farms", "insert", error);
    return data as FarmRecord;
  }

  async update(
    farmId: string,
    ownerId: string,
    accessToken: string,
    updates: FarmUpdateInput,
  ): Promise<FarmRecord> {
    const sb = createUserSupabaseClient(this.cfg, accessToken);
    const { data, error } = await sb
      .from("farms")
      .update(updates)
      .eq("id", farmId)
      .eq("owner_id", ownerId)
      .is("deleted_at", null)
      .select(FARM_COLS)
      .maybeSingle();
    if (error) throwSupabaseDbError("farms", "update", error);
    if (!data) throw new NotFoundError("Farm");
    return data as FarmRecord;
  }

  async softDelete(farmId: string, ownerId: string, accessToken: string): Promise<void> {
    const sb = createUserSupabaseClient(this.cfg, accessToken);
    const { data, error } = await sb
      .from("farms")
      .update({ deleted_at: new Date().toISOString() })
      .eq("id", farmId)
      .eq("owner_id", ownerId)
      .is("deleted_at", null)
      .select("id")
      .maybeSingle();
    if (error) throwSupabaseDbError("farms", "update", error);
    if (!data) throw new NotFoundError("Farm");
  }
}
