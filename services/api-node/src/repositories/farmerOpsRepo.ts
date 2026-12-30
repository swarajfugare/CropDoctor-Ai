import { NodeApiConfig } from "../config/env.js";
import {
  DiaryCreateInput,
  DiaryUpdateInput,
  ExpenseCreateInput,
  ExpenseUpdateInput,
  FollowUpCreateInput,
  FollowUpUpdateInput,
} from "../schemas/api.js";
import { NotFoundError, throwSupabaseDbError } from "../utils/errors.js";
import { createUserSupabaseClient } from "./supabaseClient.js";

export interface DiaryRecord {
  id: string;
  owner_id: string;
  farm_id: string;
  plot_id: string | null;
  crop_id: string | null;
  activity_type: string;
  notes: string | null;
  activity_date: string;
  created_at: string;
  updated_at: string;
}

export interface ExpenseRecord {
  id: string;
  owner_id: string;
  farm_id: string;
  crop_id: string | null;
  category: string;
  amount: number | string;
  currency: string;
  expense_date: string;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface FollowUpRecord {
  id: string;
  owner_id: string;
  crop_id: string;
  scan_id: string | null;
  image_path: string | null;
  notes: string | null;
  observed_status: string;
  created_at: string;
  updated_at: string;
}

export interface DiaryRepository {
  listByOwner(
    ownerId: string,
    accessToken: string,
    filters: { farm_id?: string; crop_id?: string; date_from?: string; date_to?: string },
  ): Promise<DiaryRecord[]>;
  getByClientRecordId?(
    ownerId: string,
    clientRecordId: string,
    accessToken: string,
  ): Promise<DiaryRecord | null>;
  create(ownerId: string, accessToken: string, input: DiaryCreateInput): Promise<DiaryRecord>;
  update(
    entryId: string,
    ownerId: string,
    accessToken: string,
    updates: DiaryUpdateInput,
  ): Promise<DiaryRecord>;
  delete(entryId: string, ownerId: string, accessToken: string): Promise<void>;
}

export interface ExpenseRepository {
  listByOwner(
    ownerId: string,
    accessToken: string,
    filters: {
      farm_id?: string;
      crop_id?: string;
      category?: string;
      date_from?: string;
      date_to?: string;
    },
  ): Promise<ExpenseRecord[]>;
  getByClientRecordId?(
    ownerId: string,
    clientRecordId: string,
    accessToken: string,
  ): Promise<ExpenseRecord | null>;
  create(ownerId: string, accessToken: string, input: ExpenseCreateInput): Promise<ExpenseRecord>;
  update(
    expenseId: string,
    ownerId: string,
    accessToken: string,
    updates: ExpenseUpdateInput,
  ): Promise<ExpenseRecord>;
  delete(expenseId: string, ownerId: string, accessToken: string): Promise<void>;
}

export interface FollowUpRepository {
  listByOwner(
    ownerId: string,
    accessToken: string,
    cropId?: string,
  ): Promise<FollowUpRecord[]>;
  getByClientRecordId?(
    ownerId: string,
    clientRecordId: string,
    accessToken: string,
  ): Promise<FollowUpRecord | null>;
  create(
    ownerId: string,
    accessToken: string,
    input: FollowUpCreateInput,
  ): Promise<FollowUpRecord>;
  update(
    followUpId: string,
    ownerId: string,
    accessToken: string,
    updates: FollowUpUpdateInput,
  ): Promise<FollowUpRecord>;
  delete(followUpId: string, ownerId: string, accessToken: string): Promise<void>;
}

const DIARY_COLS =
  "id, owner_id, farm_id, plot_id, crop_id, activity_type, notes, activity_date, created_at, updated_at";
const EXPENSE_COLS =
  "id, owner_id, farm_id, crop_id, category, amount, currency, expense_date, notes, created_at, updated_at";
const FOLLOWUP_COLS =
  "id, owner_id, crop_id, scan_id, image_path, notes, observed_status, created_at, updated_at";

export class SupabaseDiaryRepository implements DiaryRepository {
  constructor(private readonly cfg: NodeApiConfig) {}

  async listByOwner(
    ownerId: string,
    accessToken: string,
    filters: { farm_id?: string; crop_id?: string; date_from?: string; date_to?: string },
  ): Promise<DiaryRecord[]> {
    const sb = createUserSupabaseClient(this.cfg, accessToken);
    let q = sb.from("farm_diary").select(DIARY_COLS).eq("owner_id", ownerId);
    if (filters.farm_id) q = q.eq("farm_id", filters.farm_id);
    if (filters.crop_id) q = q.eq("crop_id", filters.crop_id);
    if (filters.date_from) q = q.gte("activity_date", filters.date_from);
    if (filters.date_to) q = q.lte("activity_date", filters.date_to);
    const { data, error } = await q
      .order("activity_date", { ascending: false })
      .order("created_at", { ascending: false });
    if (error) throwSupabaseDbError("farmer_ops", "query", error);
    return (data as DiaryRecord[]) ?? [];
  }

  async create(ownerId: string, accessToken: string, input: DiaryCreateInput): Promise<DiaryRecord> {
    const sb = createUserSupabaseClient(this.cfg, accessToken);
    const payload = { ...input };
    delete payload.client_record_id; // Matches migration 0001 until 0004 is applied
    const { data, error } = await sb
      .from("farm_diary")
      .insert({ ...payload, owner_id: ownerId })
      .select(DIARY_COLS)
      .single();
    if (error) throwSupabaseDbError("farmer_ops", "query", error);
    return data as DiaryRecord;
  }

  async update(
    entryId: string,
    ownerId: string,
    accessToken: string,
    updates: DiaryUpdateInput,
  ): Promise<DiaryRecord> {
    const sb = createUserSupabaseClient(this.cfg, accessToken);
    if (Object.keys(updates).length === 0) {
      const { data, error } = await sb
        .from("farm_diary")
        .select(DIARY_COLS)
        .eq("id", entryId)
        .eq("owner_id", ownerId)
        .maybeSingle();
      if (error) throwSupabaseDbError("farmer_ops", "query", error);
      if (!data) throw new NotFoundError("Diary entry");
      return data as DiaryRecord;
    }
    const { data, error } = await sb
      .from("farm_diary")
      .update(updates)
      .eq("id", entryId)
      .eq("owner_id", ownerId)
      .select(DIARY_COLS)
      .maybeSingle();
    if (error) throwSupabaseDbError("farmer_ops", "query", error);
    if (!data) throw new NotFoundError("Diary entry");
    return data as DiaryRecord;
  }

  async delete(entryId: string, ownerId: string, accessToken: string): Promise<void> {
    const sb = createUserSupabaseClient(this.cfg, accessToken);
    const { data, error } = await sb
      .from("farm_diary")
      .delete()
      .eq("id", entryId)
      .eq("owner_id", ownerId)
      .select("id")
      .maybeSingle();
    if (error) throwSupabaseDbError("farmer_ops", "query", error);
    if (!data) throw new NotFoundError("Diary entry");
  }
}

export class SupabaseExpenseRepository implements ExpenseRepository {
  constructor(private readonly cfg: NodeApiConfig) {}

  async listByOwner(
    ownerId: string,
    accessToken: string,
    filters: {
      farm_id?: string;
      crop_id?: string;
      category?: string;
      date_from?: string;
      date_to?: string;
    },
  ): Promise<ExpenseRecord[]> {
    const sb = createUserSupabaseClient(this.cfg, accessToken);
    let q = sb.from("expenses").select(EXPENSE_COLS).eq("owner_id", ownerId);
    if (filters.farm_id) q = q.eq("farm_id", filters.farm_id);
    if (filters.crop_id) q = q.eq("crop_id", filters.crop_id);
    if (filters.category) q = q.eq("category", filters.category);
    if (filters.date_from) q = q.gte("expense_date", filters.date_from);
    if (filters.date_to) q = q.lte("expense_date", filters.date_to);
    const { data, error } = await q
      .order("expense_date", { ascending: false })
      .order("created_at", { ascending: false });
    if (error) throwSupabaseDbError("farmer_ops", "query", error);
    return (data as ExpenseRecord[]) ?? [];
  }

  async create(
    ownerId: string,
    accessToken: string,
    input: ExpenseCreateInput,
  ): Promise<ExpenseRecord> {
    const sb = createUserSupabaseClient(this.cfg, accessToken);
    const payload = { ...input };
    delete payload.client_record_id;
    const { data, error } = await sb
      .from("expenses")
      .insert({ ...payload, owner_id: ownerId })
      .select(EXPENSE_COLS)
      .single();
    if (error) throwSupabaseDbError("farmer_ops", "query", error);
    return data as ExpenseRecord;
  }

  async update(
    expenseId: string,
    ownerId: string,
    accessToken: string,
    updates: ExpenseUpdateInput,
  ): Promise<ExpenseRecord> {
    const sb = createUserSupabaseClient(this.cfg, accessToken);
    if (Object.keys(updates).length === 0) {
      const { data, error } = await sb
        .from("expenses")
        .select(EXPENSE_COLS)
        .eq("id", expenseId)
        .eq("owner_id", ownerId)
        .maybeSingle();
      if (error) throwSupabaseDbError("farmer_ops", "query", error);
      if (!data) throw new NotFoundError("Expense");
      return data as ExpenseRecord;
    }
    const { data, error } = await sb
      .from("expenses")
      .update(updates)
      .eq("id", expenseId)
      .eq("owner_id", ownerId)
      .select(EXPENSE_COLS)
      .maybeSingle();
    if (error) throwSupabaseDbError("farmer_ops", "query", error);
    if (!data) throw new NotFoundError("Expense");
    return data as ExpenseRecord;
  }

  async delete(expenseId: string, ownerId: string, accessToken: string): Promise<void> {
    const sb = createUserSupabaseClient(this.cfg, accessToken);
    const { data, error } = await sb
      .from("expenses")
      .delete()
      .eq("id", expenseId)
      .eq("owner_id", ownerId)
      .select("id")
      .maybeSingle();
    if (error) throwSupabaseDbError("farmer_ops", "query", error);
    if (!data) throw new NotFoundError("Expense");
  }
}

export class SupabaseFollowUpRepository implements FollowUpRepository {
  constructor(private readonly cfg: NodeApiConfig) {}

  async listByOwner(
    ownerId: string,
    accessToken: string,
    cropId?: string,
  ): Promise<FollowUpRecord[]> {
    const sb = createUserSupabaseClient(this.cfg, accessToken);
    let q = sb.from("follow_up_records").select(FOLLOWUP_COLS).eq("owner_id", ownerId);
    if (cropId) q = q.eq("crop_id", cropId);
    const { data, error } = await q.order("created_at", { ascending: false });
    if (error) throwSupabaseDbError("farmer_ops", "query", error);
    return (data as FollowUpRecord[]) ?? [];
  }

  async create(
    ownerId: string,
    accessToken: string,
    input: FollowUpCreateInput,
  ): Promise<FollowUpRecord> {
    const sb = createUserSupabaseClient(this.cfg, accessToken);
    const payload = { ...input };
    delete payload.client_record_id;
    const { data, error } = await sb
      .from("follow_up_records")
      .insert({ ...payload, owner_id: ownerId })
      .select(FOLLOWUP_COLS)
      .single();
    if (error) throwSupabaseDbError("farmer_ops", "query", error);
    return data as FollowUpRecord;
  }

  async update(
    followUpId: string,
    ownerId: string,
    accessToken: string,
    updates: FollowUpUpdateInput,
  ): Promise<FollowUpRecord> {
    const sb = createUserSupabaseClient(this.cfg, accessToken);
    if (Object.keys(updates).length === 0) {
      const { data, error } = await sb
        .from("follow_up_records")
        .select(FOLLOWUP_COLS)
        .eq("id", followUpId)
        .eq("owner_id", ownerId)
        .maybeSingle();
      if (error) throwSupabaseDbError("farmer_ops", "query", error);
      if (!data) throw new NotFoundError("Follow-up");
      return data as FollowUpRecord;
    }
    const { data, error } = await sb
      .from("follow_up_records")
      .update(updates)
      .eq("id", followUpId)
      .eq("owner_id", ownerId)
      .select(FOLLOWUP_COLS)
      .maybeSingle();
    if (error) throwSupabaseDbError("farmer_ops", "query", error);
    if (!data) throw new NotFoundError("Follow-up");
    return data as FollowUpRecord;
  }

  async delete(followUpId: string, ownerId: string, accessToken: string): Promise<void> {
    const sb = createUserSupabaseClient(this.cfg, accessToken);
    const { data, error } = await sb
      .from("follow_up_records")
      .delete()
      .eq("id", followUpId)
      .eq("owner_id", ownerId)
      .select("id")
      .maybeSingle();
    if (error) throwSupabaseDbError("farmer_ops", "query", error);
    if (!data) throw new NotFoundError("Follow-up");
  }
}
