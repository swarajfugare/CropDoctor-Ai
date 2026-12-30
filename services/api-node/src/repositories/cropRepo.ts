import { NodeApiConfig } from "../config/env.js";
import { CropCreateInput, CropUpdateInput } from "../schemas/api.js";
import { NotFoundError, throwSupabaseDbError } from "../utils/errors.js";
import { createUserSupabaseClient } from "./supabaseClient.js";

export interface CropRecord {
  id: string;
  plot_id: string;
  owner_id: string;
  crop_name: string;
  variety: string | null;
  sowing_date: string | null;
  current_stage: string | null;
  status: string;
  deleted_at?: string | null;
  created_at: string;
  updated_at: string;
}

export interface CropRepository {
  listByPlotAndOwner(plotId: string, ownerId: string, accessToken: string): Promise<CropRecord[]>;
  getByIdAndOwner(cropId: string, ownerId: string, accessToken: string): Promise<CropRecord | null>;
  create(
    plotId: string,
    ownerId: string,
    accessToken: string,
    input: CropCreateInput,
  ): Promise<CropRecord>;
  update(
    cropId: string,
    ownerId: string,
    accessToken: string,
    updates: CropUpdateInput,
  ): Promise<CropRecord>;
  softDelete(cropId: string, ownerId: string, accessToken: string): Promise<void>;
}

const CROP_COLS =
  "id, plot_id, owner_id, crop_name, variety, sowing_date, current_stage, status, created_at, updated_at";

export class SupabaseCropRepository implements CropRepository {
  constructor(private readonly cfg: NodeApiConfig) {}

  async listByPlotAndOwner(
    plotId: string,
    ownerId: string,
    accessToken: string,
  ): Promise<CropRecord[]> {
    const sb = createUserSupabaseClient(this.cfg, accessToken);
    const { data, error } = await sb
      .from("crops")
      .select(CROP_COLS)
      .eq("plot_id", plotId)
      .eq("owner_id", ownerId)
      .is("deleted_at", null)
      .order("created_at", { ascending: false });
    if (error) throwSupabaseDbError("crops", "select", error);
    return (data as CropRecord[]) ?? [];
  }

  async getByIdAndOwner(
    cropId: string,
    ownerId: string,
    accessToken: string,
  ): Promise<CropRecord | null> {
    const sb = createUserSupabaseClient(this.cfg, accessToken);
    const { data, error } = await sb
      .from("crops")
      .select(CROP_COLS)
      .eq("id", cropId)
      .eq("owner_id", ownerId)
      .is("deleted_at", null)
      .maybeSingle();
    if (error) throwSupabaseDbError("crops", "select", error);
    return (data as CropRecord | null) ?? null;
  }

  async create(
    plotId: string,
    ownerId: string,
    accessToken: string,
    input: CropCreateInput,
  ): Promise<CropRecord> {
    const sb = createUserSupabaseClient(this.cfg, accessToken);
    const { data, error } = await sb
      .from("crops")
      .insert({ ...input, plot_id: plotId, owner_id: ownerId })
      .select(CROP_COLS)
      .single();
    if (error) throwSupabaseDbError("crops", "insert", error);
    return data as CropRecord;
  }

  async update(
    cropId: string,
    ownerId: string,
    accessToken: string,
    updates: CropUpdateInput,
  ): Promise<CropRecord> {
    if (Object.keys(updates).length === 0) {
      const existing = await this.getByIdAndOwner(cropId, ownerId, accessToken);
      if (!existing) throw new NotFoundError("Crop");
      return existing;
    }
    const sb = createUserSupabaseClient(this.cfg, accessToken);
    const { data, error } = await sb
      .from("crops")
      .update(updates)
      .eq("id", cropId)
      .eq("owner_id", ownerId)
      .is("deleted_at", null)
      .select(CROP_COLS)
      .maybeSingle();
    if (error) throwSupabaseDbError("crops", "update", error);
    if (!data) throw new NotFoundError("Crop");
    return data as CropRecord;
  }

  async softDelete(cropId: string, ownerId: string, accessToken: string): Promise<void> {
    const sb = createUserSupabaseClient(this.cfg, accessToken);
    const { data, error } = await sb
      .from("crops")
      .update({ deleted_at: new Date().toISOString() })
      .eq("id", cropId)
      .eq("owner_id", ownerId)
      .is("deleted_at", null)
      .select("id")
      .maybeSingle();
    if (error) throwSupabaseDbError("crops", "delete", error);
    if (!data) throw new NotFoundError("Crop");
  }
}
