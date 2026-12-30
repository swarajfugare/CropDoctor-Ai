import { NodeApiConfig } from "../config/env.js";
import { PlotCreateInput, PlotUpdateInput } from "../schemas/api.js";
import { NotFoundError, throwSupabaseDbError } from "../utils/errors.js";
import { createUserSupabaseClient } from "./supabaseClient.js";

export interface PlotRecord {
  id: string;
  farm_id: string;
  owner_id: string;
  name: string;
  area: number | string | null;
  area_unit: string;
  soil_type: string | null;
  irrigation_type: string | null;
  deleted_at?: string | null;
  created_at: string;
  updated_at: string;
}

export interface PlotRepository {
  listByFarmAndOwner(farmId: string, ownerId: string, accessToken: string): Promise<PlotRecord[]>;
  getByIdAndOwner(plotId: string, ownerId: string, accessToken: string): Promise<PlotRecord | null>;
  create(
    farmId: string,
    ownerId: string,
    accessToken: string,
    input: PlotCreateInput,
  ): Promise<PlotRecord>;
  update(
    plotId: string,
    ownerId: string,
    accessToken: string,
    updates: PlotUpdateInput,
  ): Promise<PlotRecord>;
  softDelete(plotId: string, ownerId: string, accessToken: string): Promise<void>;
}

const PLOT_COLS =
  "id, farm_id, owner_id, name, area, area_unit, soil_type, irrigation_type, created_at, updated_at";

export class SupabasePlotRepository implements PlotRepository {
  constructor(private readonly cfg: NodeApiConfig) {}

  async listByFarmAndOwner(
    farmId: string,
    ownerId: string,
    accessToken: string,
  ): Promise<PlotRecord[]> {
    const sb = createUserSupabaseClient(this.cfg, accessToken);
    const { data, error } = await sb
      .from("plots")
      .select(PLOT_COLS)
      .eq("farm_id", farmId)
      .eq("owner_id", ownerId)
      .is("deleted_at", null)
      .order("created_at", { ascending: false });
    if (error) throwSupabaseDbError("plots", "select", error);
    return (data as PlotRecord[]) ?? [];
  }

  async getByIdAndOwner(
    plotId: string,
    ownerId: string,
    accessToken: string,
  ): Promise<PlotRecord | null> {
    const sb = createUserSupabaseClient(this.cfg, accessToken);
    const { data, error } = await sb
      .from("plots")
      .select(PLOT_COLS)
      .eq("id", plotId)
      .eq("owner_id", ownerId)
      .is("deleted_at", null)
      .maybeSingle();
    if (error) throwSupabaseDbError("plots", "select", error);
    return (data as PlotRecord | null) ?? null;
  }

  async create(
    farmId: string,
    ownerId: string,
    accessToken: string,
    input: PlotCreateInput,
  ): Promise<PlotRecord> {
    const sb = createUserSupabaseClient(this.cfg, accessToken);
    const { data, error } = await sb
      .from("plots")
      .insert({ ...input, farm_id: farmId, owner_id: ownerId })
      .select(PLOT_COLS)
      .single();
    if (error) throwSupabaseDbError("plots", "insert", error);
    return data as PlotRecord;
  }

  async update(
    plotId: string,
    ownerId: string,
    accessToken: string,
    updates: PlotUpdateInput,
  ): Promise<PlotRecord> {
    if (Object.keys(updates).length === 0) {
      const existing = await this.getByIdAndOwner(plotId, ownerId, accessToken);
      if (!existing) throw new NotFoundError("Plot");
      return existing;
    }
    const sb = createUserSupabaseClient(this.cfg, accessToken);
    const { data, error } = await sb
      .from("plots")
      .update(updates)
      .eq("id", plotId)
      .eq("owner_id", ownerId)
      .is("deleted_at", null)
      .select(PLOT_COLS)
      .maybeSingle();
    if (error) throwSupabaseDbError("plots", "update", error);
    if (!data) throw new NotFoundError("Plot");
    return data as PlotRecord;
  }

  async softDelete(plotId: string, ownerId: string, accessToken: string): Promise<void> {
    const sb = createUserSupabaseClient(this.cfg, accessToken);
    const { data, error } = await sb
      .from("plots")
      .update({ deleted_at: new Date().toISOString() })
      .eq("id", plotId)
      .eq("owner_id", ownerId)
      .is("deleted_at", null)
      .select("id")
      .maybeSingle();
    if (error) throwSupabaseDbError("plots", "delete", error);
    if (!data) throw new NotFoundError("Plot");
  }
}
