import { createClient } from "@supabase/supabase-js";
import { NodeApiConfig } from "../config/env.js";
import { ServiceUnavailableError, throwSupabaseDbError } from "../utils/errors.js";
import { createUserSupabaseClient } from "./supabaseClient.js";

export interface ReportsOverviewResult {
  total_farms: number;
  total_plots: number;
  total_crops: number;
  total_scans: number;
  pending_follow_ups: number;
  total_expenses: number;
  currency: string;
  scans_by_farm: Array<{ label: string; count: number }>;
  scans_by_crop: Array<{ label: string; count: number }>;
  expenses_by_category: Array<{ category: string; total: number }>;
}

export interface ExpenseReportResult {
  total_amount: number;
  currency: string;
  count: number;
  by_category: Array<{ category: string; total: number }>;
  by_month: Array<{ category: string; total: number }>;
}

export interface CropHealthTimelineResult {
  crop_id: string;
  crop_name: string;
  variety: string | null;
  status: string;
  sowing_date: string | null;
  plot_id: string;
  farm_id: string | null;
  total_scans: number;
  total_follow_ups: number;
  total_diary_entries: number;
  total_expenses: number;
  events: Array<{
    event_type: "crop_added" | "scan" | "follow_up" | "diary" | "expense";
    title: string;
    timestamp: string;
    description: string | null;
    record_id: string;
  }>;
}

export interface AdvisoryItemResult {
  id: string;
  disease_id: string;
  crop_name: string;
  disease_name: string;
  title: string;
  symptoms: string;
  prevention: string | null;
  content: string;
  safety_note: string | null;
  region: string | null;
  source_url: string | null;
  reviewed_by: string | null;
  reviewed_at: string | null;
  review_status: string;
  language: string;
  updated_at: string;
}

export interface ReportsRepository {
  buildOverview(
    ownerId: string,
    accessToken: string,
    filters: { date_from?: string; date_to?: string },
  ): Promise<ReportsOverviewResult>;
  buildExpenseReport(
    ownerId: string,
    accessToken: string,
    filters: { date_from?: string; date_to?: string },
  ): Promise<ExpenseReportResult>;
  buildCropTimeline(
    cropId: string,
    ownerId: string,
    accessToken: string,
  ): Promise<CropHealthTimelineResult | null>;
}

export interface AdvisoryRepository {
  listApproved(filters: { language: string; crop_name?: string }): Promise<AdvisoryItemResult[]>;
  getApprovedById(advisoryId: string): Promise<AdvisoryItemResult | null>;
}

function toCents(val: number | string): number {
  const num = typeof val === "number" ? val : Number(val);
  return Number.isFinite(num) ? Math.round(num * 100) : 0;
}

function fromCents(cents: number): number {
  return Math.round(cents) / 100;
}

const SUPABASE_PAGE_SIZE = 1000;

export interface PaginatedQuery<T> {
  range(from: number, to: number): PromiseLike<{ data: T[] | null; error: { message: string } | null }>;
}

/**
 * Fetches all matching rows across PostgREST 1000-row pages so report totals
 * are never silently truncated when a farmer has >1,000 records.
 */
export async function fetchAllPages<T>(
  buildPageQuery: () => PaginatedQuery<T>,
  pageSize = SUPABASE_PAGE_SIZE,
): Promise<T[]> {
  const all: T[] = [];
  for (let offset = 0; ; offset += pageSize) {
    const { data, error } = await buildPageQuery().range(offset, offset + pageSize - 1);
    if (error) throwSupabaseDbError("reports_advisory", "query", error);
    const batch = data ?? [];
    all.push(...batch);
    if (batch.length < pageSize) break;
  }
  return all;
}

export class SupabaseReportsRepository implements ReportsRepository {
  constructor(private readonly cfg: NodeApiConfig) {}

  async buildOverview(
    ownerId: string,
    accessToken: string,
    filters: { date_from?: string; date_to?: string },
  ): Promise<ReportsOverviewResult> {
    const sb = createUserSupabaseClient(this.cfg, accessToken);

    const buildScansQ = () => {
      let q = sb
        .from("scan_reports")
        .select("id, farm_id, crop_id, created_at")
        .eq("owner_id", ownerId)
        .is("deleted_at", null);
      if (filters.date_from) q = q.gte("created_at", `${filters.date_from}T00:00:00.000Z`);
      if (filters.date_to) q = q.lte("created_at", `${filters.date_to}T23:59:59.999Z`);
      return q.order("id", { ascending: true });
    };

    const buildExpQ = () => {
      let q = sb
        .from("expenses")
        .select("category, amount, expense_date")
        .eq("owner_id", ownerId);
      if (filters.date_from) q = q.gte("expense_date", filters.date_from);
      if (filters.date_to) q = q.lte("expense_date", filters.date_to);
      return q.order("id", { ascending: true });
    };

    const [farms, plots, crops, scans, expenses, fuRes] = await Promise.all([
      fetchAllPages<{ id: string; name: string }>(() =>
        sb.from("farms").select("id, name").eq("owner_id", ownerId).is("deleted_at", null).order("id", { ascending: true }),
      ),
      fetchAllPages<{ id: string }>(() =>
        sb.from("plots").select("id").eq("owner_id", ownerId).is("deleted_at", null).order("id", { ascending: true }),
      ),
      fetchAllPages<{ id: string; crop_name: string }>(() =>
        sb.from("crops").select("id, crop_name").eq("owner_id", ownerId).is("deleted_at", null).order("id", { ascending: true }),
      ),
      fetchAllPages<{ id: string; farm_id: string; crop_id: string | null }>(buildScansQ),
      fetchAllPages<{ category: string; amount: number | string }>(buildExpQ),
      sb
        .from("follow_up_records")
        .select("id", { count: "exact", head: true })
        .eq("owner_id", ownerId)
        .neq("observed_status", "resolved"),
    ]);

    if (fuRes.error) throwSupabaseDbError("reports_advisory", "query", fuRes.error);

    const farmNames = new Map(farms.map((f) => [f.id, f.name]));
    const cropNames = new Map(crops.map((c) => [c.id, c.crop_name]));

    const farmCounts = new Map<string, number>();
    const cropCounts = new Map<string, number>();
    for (const s of scans) {
      const fname = farmNames.get(s.farm_id) ?? "Unknown Farm";
      farmCounts.set(fname, (farmCounts.get(fname) ?? 0) + 1);
      if (s.crop_id) {
        const cname = cropNames.get(s.crop_id) ?? "Unassigned";
        cropCounts.set(cname, (cropCounts.get(cname) ?? 0) + 1);
      }
    }

    const expByCatCents = new Map<string, number>();
    let totalExpCents = 0;
    for (const e of expenses) {
      const cents = toCents(e.amount);
      totalExpCents += cents;
      expByCatCents.set(e.category, (expByCatCents.get(e.category) ?? 0) + cents);
    }

    return {
      total_farms: farms.length,
      total_plots: plots.length,
      total_crops: crops.length,
      total_scans: scans.length,
      pending_follow_ups: fuRes.count ?? 0,
      total_expenses: fromCents(totalExpCents),
      currency: "INR",
      scans_by_farm: [...farmCounts.entries()]
        .sort((a, b) => b[1] - a[1])
        .map(([label, count]) => ({ label, count })),
      scans_by_crop: [...cropCounts.entries()]
        .sort((a, b) => b[1] - a[1])
        .map(([label, count]) => ({ label, count })),
      expenses_by_category: [...expByCatCents.entries()]
        .sort((a, b) => a[0].localeCompare(b[0]))
        .map(([category, cents]) => ({ category, total: fromCents(cents) })),
    };
  }

  async buildExpenseReport(
    ownerId: string,
    accessToken: string,
    filters: { date_from?: string; date_to?: string },
  ): Promise<ExpenseReportResult> {
    const sb = createUserSupabaseClient(this.cfg, accessToken);
    const items = await fetchAllPages<{
      category: string;
      amount: number | string;
      expense_date: string;
    }>(() => {
      let q = sb
        .from("expenses")
        .select("category, amount, expense_date")
        .eq("owner_id", ownerId);
      if (filters.date_from) q = q.gte("expense_date", filters.date_from);
      if (filters.date_to) q = q.lte("expense_date", filters.date_to);
      return q.order("id", { ascending: true });
    });
    const byCatCents = new Map<string, number>();
    const byMonthCents = new Map<string, number>();
    let totalCents = 0;

    for (const e of items) {
      const cents = toCents(e.amount);
      totalCents += cents;
      byCatCents.set(e.category, (byCatCents.get(e.category) ?? 0) + cents);
      const month = e.expense_date.slice(0, 7);
      byMonthCents.set(month, (byMonthCents.get(month) ?? 0) + cents);
    }

    return {
      total_amount: fromCents(totalCents),
      currency: "INR",
      count: items.length,
      by_category: [...byCatCents.entries()]
        .sort((a, b) => a[0].localeCompare(b[0]))
        .map(([category, cents]) => ({ category, total: fromCents(cents) })),
      by_month: [...byMonthCents.entries()]
        .sort((a, b) => a[0].localeCompare(b[0]))
        .map(([category, cents]) => ({ category, total: fromCents(cents) })),
    };
  }

  async buildCropTimeline(
    cropId: string,
    ownerId: string,
    accessToken: string,
  ): Promise<CropHealthTimelineResult | null> {
    const sb = createUserSupabaseClient(this.cfg, accessToken);
    const { data: crop, error: cropErr } = await sb
      .from("crops")
      .select("id, plot_id, crop_name, variety, status, sowing_date, current_stage, created_at")
      .eq("id", cropId)
      .eq("owner_id", ownerId)
      .is("deleted_at", null)
      .maybeSingle();
    if (cropErr) throwSupabaseDbError("reports_advisory", "query", cropErr);
    if (!crop) return null;

    const [plotRes, scans, followUps, diary, expenses] = await Promise.all([
      sb.from("plots").select("farm_id").eq("id", crop.plot_id).maybeSingle(),
      fetchAllPages<{
        id: string;
        predicted_issue: string;
        model_version: string;
        review_status: string;
        created_at: string;
      }>(() =>
        sb
          .from("scan_reports")
          .select("id, predicted_issue, model_version, review_status, created_at")
          .eq("owner_id", ownerId)
          .eq("crop_id", cropId)
          .is("deleted_at", null)
          .order("id", { ascending: true }),
      ),
      fetchAllPages<{
        id: string;
        observed_status: string;
        notes: string | null;
        created_at: string;
      }>(() =>
        sb
          .from("follow_up_records")
          .select("id, observed_status, notes, created_at")
          .eq("owner_id", ownerId)
          .eq("crop_id", cropId)
          .order("id", { ascending: true }),
      ),
      fetchAllPages<{
        id: string;
        activity_type: string;
        notes: string | null;
        activity_date: string;
      }>(() =>
        sb
          .from("farm_diary")
          .select("id, activity_type, notes, activity_date")
          .eq("owner_id", ownerId)
          .eq("crop_id", cropId)
          .order("id", { ascending: true }),
      ),
      fetchAllPages<{
        id: string;
        category: string;
        amount: number | string;
        currency: string;
        notes: string | null;
        expense_date: string;
      }>(() =>
        sb
          .from("expenses")
          .select("id, category, amount, currency, notes, expense_date")
          .eq("owner_id", ownerId)
          .eq("crop_id", cropId)
          .order("id", { ascending: true }),
      ),
    ]);

    if (plotRes.error) throwSupabaseDbError("reports_advisory", "query", plotRes.error);

    const events: CropHealthTimelineResult["events"] = [
      {
        event_type: "crop_added",
        title: `Crop added: ${crop.crop_name}`,
        timestamp: crop.created_at,
        description: crop.variety ?? crop.current_stage ?? null,
        record_id: crop.id,
      },
    ];

    for (const s of scans) {
      events.push({
        event_type: "scan",
        title: `AI Scan: ${s.predicted_issue.replace(/_/g, " ")}`,
        timestamp: s.created_at,
        description: `Model ${s.model_version} (${s.review_status})`,
        record_id: s.id,
      });
    }
    for (const f of followUps) {
      events.push({
        event_type: "follow_up",
        title: `Follow-up (${f.observed_status})`,
        timestamp: f.created_at,
        description: f.notes,
        record_id: f.id,
      });
    }
    for (const d of diary) {
      events.push({
        event_type: "diary",
        title: `Diary: ${d.activity_type}`,
        timestamp: `${d.activity_date}T00:00:00.000Z`,
        description: d.notes,
        record_id: d.id,
      });
    }

    let totalExpCents = 0;
    for (const e of expenses) {
      totalExpCents += toCents(e.amount);
      events.push({
        event_type: "expense",
        title: `Expense: ${e.category} (${e.amount} ${e.currency})`,
        timestamp: `${e.expense_date}T00:00:00.000Z`,
        description: e.notes,
        record_id: e.id,
      });
    }

    events.sort((a, b) => Date.parse(b.timestamp) - Date.parse(a.timestamp));

    return {
      crop_id: crop.id,
      crop_name: crop.crop_name,
      variety: crop.variety ?? null,
      status: crop.status,
      sowing_date: crop.sowing_date ?? null,
      plot_id: crop.plot_id,
      farm_id: (plotRes.data as { farm_id: string } | null)?.farm_id ?? null,
      total_scans: scans.length,
      total_follow_ups: followUps.length,
      total_diary_entries: diary.length,
      total_expenses: fromCents(totalExpCents),
      events,
    };
  }
}

interface JoinedAdvisoryRow {
  id: string;
  disease_id: string;
  title: string;
  content: string;
  safety_note: string | null;
  region: string | null;
  review_status: string;
  language: string;
  updated_at: string;
  disease_knowledge: {
    id: string;
    crop_name: string;
    disease_name: string;
    symptoms: string;
    prevention: string | null;
    source_url: string | null;
    reviewed_by: string | null;
    reviewed_at: string | null;
    is_published: boolean;
  };
}

function mapJoinedAdvisory(row: JoinedAdvisoryRow): AdvisoryItemResult {
  const dis = row.disease_knowledge;
  return {
    id: row.id,
    disease_id: dis.id,
    crop_name: dis.crop_name,
    disease_name: dis.disease_name,
    title: row.title,
    symptoms: dis.symptoms,
    prevention: dis.prevention,
    content: row.content,
    safety_note: row.safety_note,
    region: row.region,
    source_url: dis.source_url,
    reviewed_by: dis.reviewed_by,
    reviewed_at: dis.reviewed_at,
    review_status: row.review_status,
    language: row.language,
    updated_at: row.updated_at,
  };
}

const ADVISORY_SELECT =
  "id, disease_id, title, content, safety_note, region, review_status, language, updated_at, disease_knowledge!inner(id, crop_name, disease_name, symptoms, prevention, source_url, reviewed_by, reviewed_at, is_published)";

export class SupabaseAdvisoryRepository implements AdvisoryRepository {
  constructor(private readonly cfg: NodeApiConfig) {}

  private getAnonClient() {
    if (!this.cfg.supabaseUrl || !this.cfg.supabaseAnonKey) {
      throw new ServiceUnavailableError(
        "SUPABASE_NOT_CONFIGURED",
        "Supabase client configuration is missing.",
      );
    }
    return createClient(this.cfg.supabaseUrl, this.cfg.supabaseAnonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }

  async listApproved(filters: {
    language: string;
    crop_name?: string;
  }): Promise<AdvisoryItemResult[]> {
    const sb = this.getAnonClient();
    const rows = await fetchAllPages<JoinedAdvisoryRow>(() => {
      let q = sb
        .from("advisory_content")
        .select(ADVISORY_SELECT)
        .eq("review_status", "approved")
        .eq("language", filters.language)
        .eq("disease_knowledge.is_published", true);
      if (filters.crop_name && filters.crop_name.trim()) {
        q = q.ilike("disease_knowledge.crop_name", `%${filters.crop_name.trim()}%`);
      }
      return q.order("id", { ascending: true }) as unknown as PaginatedQuery<JoinedAdvisoryRow>;
    });
    return rows.map(mapJoinedAdvisory);
  }

  async getApprovedById(advisoryId: string): Promise<AdvisoryItemResult | null> {
    const sb = this.getAnonClient();
    const { data, error } = await sb
      .from("advisory_content")
      .select(ADVISORY_SELECT)
      .eq("id", advisoryId)
      .eq("review_status", "approved")
      .eq("disease_knowledge.is_published", true)
      .maybeSingle();
    if (error) throwSupabaseDbError("reports_advisory", "query", error);
    return data ? mapJoinedAdvisory(data as unknown as JoinedAdvisoryRow) : null;
  }
}
