import { SignJWT } from "jose";
import { describe, expect, it } from "vitest";
import { buildApp } from "../src/app.js";
import { loadConfig } from "../src/config/env.js";
import { CropRecord, CropRepository } from "../src/repositories/cropRepo.js";
import {
  AdvisoryItemResult,
  AdvisoryRepository,
  CropHealthTimelineResult,
  ExpenseReportResult,
  fetchAllPages,
  ReportsOverviewResult,
  ReportsRepository,
} from "../src/repositories/reportsAdvisoryRepo.js";
import { ScanReportRecord, ScanRepository } from "../src/repositories/scanRepo.js";
import { StorageService } from "../src/services/storageService.js";

const JWT_SECRET = "test-secret-key-at-least-32-chars-long";
const FARMER_A = "11111111-1111-4111-8111-111111111111";
const FARMER_B = "22222222-2222-4222-8222-222222222222";

async function signJwt(sub: string) {
  const key = new TextEncoder().encode(JWT_SECRET);
  const now = Math.floor(Date.now() / 1000);
  return new SignJWT({ email: `${sub}@example.com`, role: "authenticated" })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(sub)
    .setAudience("authenticated")
    .setIssuedAt(now - 60)
    .setExpirationTime(now + 3600)
    .sign(key);
}

interface StoreData {
  farms: Array<{ id: string; owner_id: string; name: string; deleted_at?: string | null }>;
  plots: Array<{ id: string; owner_id: string; farm_id: string; deleted_at?: string | null }>;
  crops: Array<{
    id: string;
    owner_id: string;
    plot_id: string;
    crop_name: string;
    variety: string | null;
    status: string;
    sowing_date: string | null;
    created_at: string;
    deleted_at?: string | null;
  }>;
  scans: ScanReportRecord[];
  expenses: Array<{
    id: string;
    owner_id: string;
    crop_id: string | null;
    category: string;
    amount: number;
    currency: string;
    expense_date: string;
    notes: string | null;
  }>;
  diary: Array<{
    id: string;
    owner_id: string;
    crop_id: string | null;
    activity_type: string;
    activity_date: string;
    notes: string | null;
  }>;
  followUps: Array<{
    id: string;
    owner_id: string;
    crop_id: string;
    observed_status: string;
    notes: string | null;
    created_at: string;
  }>;
}

class MemReportsRepo implements ReportsRepository {
  constructor(private readonly db: StoreData) {}

  async buildOverview(
    ownerId: string,
    _t: string,
    filters: { date_from?: string; date_to?: string },
  ): Promise<ReportsOverviewResult> {
    const farms = this.db.farms.filter((f) => f.owner_id === ownerId && !f.deleted_at);
    const plots = this.db.plots.filter((p) => p.owner_id === ownerId && !p.deleted_at);
    const crops = this.db.crops.filter((c) => c.owner_id === ownerId && !c.deleted_at);
    const scans = this.db.scans.filter((s) => {
      if (s.owner_id !== ownerId || s.deleted_at) return false;
      const d = s.created_at.slice(0, 10);
      if (filters.date_from && d < filters.date_from) return false;
      if (filters.date_to && d > filters.date_to) return false;
      return true;
    });
    const expenses = this.db.expenses.filter((e) => {
      if (e.owner_id !== ownerId) return false;
      if (filters.date_from && e.expense_date < filters.date_from) return false;
      if (filters.date_to && e.expense_date > filters.date_to) return false;
      return true;
    });
    const pendingFollowUps = this.db.followUps.filter(
      (f) => f.owner_id === ownerId && f.observed_status !== "resolved",
    ).length;

    const farmNames = new Map(farms.map((f) => [f.id, f.name]));
    const cropNames = new Map(crops.map((c) => [c.id, c.crop_name]));
    const farmCounts = new Map<string, number>();
    const cropCounts = new Map<string, number>();
    for (const s of scans) {
      const fn = farmNames.get(s.farm_id) ?? "Unknown Farm";
      farmCounts.set(fn, (farmCounts.get(fn) ?? 0) + 1);
      if (s.crop_id) {
        const cn = cropNames.get(s.crop_id) ?? "Unassigned";
        cropCounts.set(cn, (cropCounts.get(cn) ?? 0) + 1);
      }
    }

    const byCat = new Map<string, number>();
    let total = 0;
    for (const e of expenses) {
      total += Math.round(e.amount * 100);
      byCat.set(e.category, (byCat.get(e.category) ?? 0) + Math.round(e.amount * 100));
    }

    return {
      total_farms: farms.length,
      total_plots: plots.length,
      total_crops: crops.length,
      total_scans: scans.length,
      pending_follow_ups: pendingFollowUps,
      total_expenses: total / 100,
      currency: "INR",
      scans_by_farm: [...farmCounts.entries()].map(([label, count]) => ({ label, count })),
      scans_by_crop: [...cropCounts.entries()].map(([label, count]) => ({ label, count })),
      expenses_by_category: [...byCat.entries()]
        .sort((a, b) => a[0].localeCompare(b[0]))
        .map(([category, cents]) => ({ category, total: cents / 100 })),
    };
  }

  async buildExpenseReport(
    ownerId: string,
    _t: string,
    filters: { date_from?: string; date_to?: string },
  ): Promise<ExpenseReportResult> {
    const items = this.db.expenses.filter((e) => {
      if (e.owner_id !== ownerId) return false;
      if (filters.date_from && e.expense_date < filters.date_from) return false;
      if (filters.date_to && e.expense_date > filters.date_to) return false;
      return true;
    });
    const byCat = new Map<string, number>();
    const byMonth = new Map<string, number>();
    let total = 0;
    for (const e of items) {
      const c = Math.round(e.amount * 100);
      total += c;
      byCat.set(e.category, (byCat.get(e.category) ?? 0) + c);
      const m = e.expense_date.slice(0, 7);
      byMonth.set(m, (byMonth.get(m) ?? 0) + c);
    }
    return {
      total_amount: total / 100,
      currency: "INR",
      count: items.length,
      by_category: [...byCat.entries()]
        .sort((a, b) => a[0].localeCompare(b[0]))
        .map(([category, cents]) => ({ category, total: cents / 100 })),
      by_month: [...byMonth.entries()]
        .sort((a, b) => a[0].localeCompare(b[0]))
        .map(([category, cents]) => ({ category, total: cents / 100 })),
    };
  }

  async buildCropTimeline(cropId: string, ownerId: string): Promise<CropHealthTimelineResult | null> {
    const crop = this.db.crops.find(
      (c) => c.id === cropId && c.owner_id === ownerId && !c.deleted_at,
    );
    if (!crop) return null;
    const plot = this.db.plots.find((p) => p.id === crop.plot_id);
    const scans = this.db.scans.filter(
      (s) => s.owner_id === ownerId && s.crop_id === cropId && !s.deleted_at,
    );
    const fus = this.db.followUps.filter((f) => f.owner_id === ownerId && f.crop_id === cropId);
    const diary = this.db.diary.filter((d) => d.owner_id === ownerId && d.crop_id === cropId);
    const exps = this.db.expenses.filter((e) => e.owner_id === ownerId && e.crop_id === cropId);

    const events: CropHealthTimelineResult["events"] = [
      {
        event_type: "crop_added",
        title: `Crop added: ${crop.crop_name}`,
        timestamp: crop.created_at,
        description: crop.variety,
        record_id: crop.id,
      },
      ...scans.map((s) => ({
        event_type: "scan" as const,
        title: `AI Scan: ${s.predicted_issue.replace(/_/g, " ")}`,
        timestamp: s.created_at,
        description: `Model ${s.model_version} (${s.review_status})`,
        record_id: s.id,
      })),
      ...fus.map((f) => ({
        event_type: "follow_up" as const,
        title: `Follow-up (${f.observed_status})`,
        timestamp: f.created_at,
        description: f.notes,
        record_id: f.id,
      })),
      ...diary.map((d) => ({
        event_type: "diary" as const,
        title: `Diary: ${d.activity_type}`,
        timestamp: `${d.activity_date}T00:00:00.000Z`,
        description: d.notes,
        record_id: d.id,
      })),
      ...exps.map((e) => ({
        event_type: "expense" as const,
        title: `Expense: ${e.category} (${e.amount} ${e.currency})`,
        timestamp: `${e.expense_date}T00:00:00.000Z`,
        description: e.notes,
        record_id: e.id,
      })),
    ].sort((a, b) => Date.parse(b.timestamp) - Date.parse(a.timestamp));

    return {
      crop_id: crop.id,
      crop_name: crop.crop_name,
      variety: crop.variety,
      status: crop.status,
      sowing_date: crop.sowing_date,
      plot_id: crop.plot_id,
      farm_id: plot?.farm_id ?? null,
      total_scans: scans.length,
      total_follow_ups: fus.length,
      total_diary_entries: diary.length,
      total_expenses: exps.reduce((acc, e) => acc + e.amount, 0),
      events,
    };
  }
}

class MemAdvisoryRepo implements AdvisoryRepository {
  rows: Array<AdvisoryItemResult & { is_published: boolean; admin_notes?: string }> = [];

  private stripInternal(r: AdvisoryItemResult & { is_published: boolean; admin_notes?: string }): AdvisoryItemResult {
    const copy = { ...r };
    delete (copy as { is_published?: boolean }).is_published;
    delete (copy as { admin_notes?: string }).admin_notes;
    return copy;
  }

  async listApproved(filters: { language: string; crop_name?: string }) {
    return this.rows
      .filter((r) => {
        if (r.review_status !== "approved" || !r.is_published) return false;
        if (r.language !== filters.language) return false;
        if (
          filters.crop_name &&
          !r.crop_name.toLowerCase().includes(filters.crop_name.trim().toLowerCase())
        ) {
          return false;
        }
        return true;
      })
      .map((r) => this.stripInternal(r));
  }

  async getApprovedById(advisoryId: string) {
    const r = this.rows.find(
      (item) => item.id === advisoryId && item.review_status === "approved" && item.is_published,
    );
    return r ? this.stripInternal(r) : null;
  }
}

class StubScanRepo implements ScanRepository {
  constructor(private readonly scans: ScanReportRecord[]) {}
  async getByClientRecordId() {
    return null;
  }
  async createScan(): Promise<ScanReportRecord> {
    throw new Error("unused");
  }
  async listScans(
    ownerId: string,
    _t: string,
    filters: { farm_id?: string; plot_id?: string; crop_id?: string },
  ) {
    return this.scans.filter((s) => {
      if (s.owner_id !== ownerId || s.deleted_at) return false;
      if (filters.farm_id && s.farm_id !== filters.farm_id) return false;
      if (filters.plot_id && s.plot_id !== filters.plot_id) return false;
      if (filters.crop_id && s.crop_id !== filters.crop_id) return false;
      return true;
    });
  }
  async getByIdAndOwner() {
    return null;
  }
  async createFeedback(): Promise<never> {
    throw new Error("unused");
  }
  async findPublishedKnowledge() {
    return { disease: null, advisory: null };
  }
}

class StubCropRepo implements CropRepository {
  constructor(private readonly crops: StoreData["crops"]) {}
  async listByPlotAndOwner() {
    return [];
  }
  async getByIdAndOwner(cropId: string, ownerId: string): Promise<CropRecord | null> {
    const c = this.crops.find((x) => x.id === cropId && x.owner_id === ownerId && !x.deleted_at);
    return c ? { ...c, current_stage: null, updated_at: c.created_at } : null;
  }
  async create(): Promise<CropRecord> {
    throw new Error("unused");
  }
  async update(): Promise<CropRecord> {
    throw new Error("unused");
  }
  async softDelete() {}
}

class StubStorage implements StorageService {
  async uploadPrivateImage() {
    return true;
  }
  async createSignedUrl(path: string) {
    return `https://signed.example.local/${path}`;
  }
  async deletePrivateImage() {
    return true;
  }
}

describe("Phase 7.10 Reports & Advisory API Migration (Mocked Repositories)", () => {
  it("enforces authentication (401), owner isolation, and date validation on Reports", async () => {
    const farmA = crypto.randomUUID();
    const plotA = crypto.randomUUID();
    const cropA = crypto.randomUUID();
    const deletedCropA = crypto.randomUUID();

    const db: StoreData = {
      farms: [
        { id: farmA, owner_id: FARMER_A, name: "A Farm" },
        { id: crypto.randomUUID(), owner_id: FARMER_A, name: "Deleted Farm", deleted_at: "2026-06-01T00:00:00Z" },
      ],
      plots: [{ id: plotA, owner_id: FARMER_A, farm_id: farmA }],
      crops: [
        {
          id: cropA,
          owner_id: FARMER_A,
          plot_id: plotA,
          crop_name: "Tomato",
          variety: "Roma",
          status: "active",
          sowing_date: "2026-05-01",
          created_at: "2026-05-01T08:00:00.000Z",
        },
        {
          id: deletedCropA,
          owner_id: FARMER_A,
          plot_id: plotA,
          crop_name: "Old Crop",
          variety: null,
          status: "archived",
          sowing_date: null,
          created_at: "2026-01-01T08:00:00.000Z",
          deleted_at: "2026-02-01T00:00:00.000Z",
        },
      ],
      scans: [
        {
          id: crypto.randomUUID(),
          owner_id: FARMER_A,
          farm_id: farmA,
          plot_id: plotA,
          crop_id: cropA,
          disease_id: null,
          client_record_id: null,
          image_path: `${FARMER_A}/s1.jpg`,
          predicted_issue: "Tomato_Early_Blight",
          confidence: 0.85,
          model_version: "gemini:gemini-2.5-flash",
          is_low_confidence: false,
          review_status: "unreviewed",
          farmer_notes: null,
          inference_meta: { model_ready: true },
          created_at: "2026-06-15T10:00:00.000Z",
        },
        {
          id: crypto.randomUUID(),
          owner_id: FARMER_A,
          farm_id: farmA,
          plot_id: plotA,
          crop_id: cropA,
          disease_id: null,
          client_record_id: null,
          image_path: `${FARMER_A}/deleted.jpg`,
          predicted_issue: "Deleted",
          confidence: null,
          model_version: "gemini:gemini-2.5-flash",
          is_low_confidence: true,
          review_status: "pending_review",
          farmer_notes: null,
          inference_meta: {},
          deleted_at: "2026-06-16T00:00:00.000Z",
          created_at: "2026-06-15T12:00:00.000Z",
        },
      ],
      expenses: [
        {
          id: crypto.randomUUID(),
          owner_id: FARMER_A,
          crop_id: cropA,
          category: "Seeds",
          amount: 120.5,
          currency: "INR",
          expense_date: "2026-05-10",
          notes: "Hybrid seeds",
        },
        {
          id: crypto.randomUUID(),
          owner_id: FARMER_A,
          crop_id: cropA,
          category: "Fertilizer",
          amount: 200.25,
          currency: "INR",
          expense_date: "2026-06-12",
          notes: null,
        },
      ],
      diary: [
        {
          id: crypto.randomUUID(),
          owner_id: FARMER_A,
          crop_id: cropA,
          activity_type: "Irrigation",
          activity_date: "2026-06-10",
          notes: "Drip 2h",
        },
      ],
      followUps: [
        {
          id: crypto.randomUUID(),
          owner_id: FARMER_A,
          crop_id: cropA,
          observed_status: "monitoring",
          notes: "Checking spots",
          created_at: "2026-06-16T09:00:00.000Z",
        },
      ],
    };

    const app = await buildApp({
      config: loadConfig({ NODE_ENV: "test", SUPABASE_JWT_SECRET: JWT_SECRET }),
      reportsRepo: new MemReportsRepo(db),
      scanRepo: new StubScanRepo(db.scans),
      cropRepo: new StubCropRepo(db.crops),
      storageService: new StubStorage(),
      advisoryRepo: new MemAdvisoryRepo(),
    });
    const tokA = await signJwt(FARMER_A);
    const tokB = await signJwt(FARMER_B);

    // Unauthenticated 401
    for (const url of [
      "/api/v1/reports/overview",
      "/api/v1/reports/scans",
      "/api/v1/reports/expenses",
      `/api/v1/reports/crop-health/${cropA}`,
    ]) {
      expect((await app.inject({ method: "GET", url })).statusCode).toBe(401);
    }

    // Invalid date range & UUID -> 422
    expect((await app.inject({ method: "GET", url: "/api/v1/reports/overview?date_from=2026-07-01&date_to=2026-06-01", headers: { authorization: `Bearer ${tokA}` } })).statusCode).toBe(422);
    expect((await app.inject({ method: "GET", url: "/api/v1/reports/expenses?date_from=2026-02-30", headers: { authorization: `Bearer ${tokA}` } })).statusCode).toBe(422);
    expect((await app.inject({ method: "GET", url: "/api/v1/reports/crop-health/bad-uuid", headers: { authorization: `Bearer ${tokA}` } })).statusCode).toBe(422);

    // Farmer A overview (excludes deleted farm, deleted crop, deleted scan)
    const ovA = await app.inject({
      method: "GET",
      url: "/api/v1/reports/overview",
      headers: { authorization: `Bearer ${tokA}` },
    });
    expect(ovA.statusCode).toBe(200);
    expect(ovA.json()).toMatchObject({
      total_farms: 1,
      total_plots: 1,
      total_crops: 1,
      total_scans: 1,
      pending_follow_ups: 1,
      total_expenses: 320.75,
      currency: "INR",
    });

    // Date-filtered expense report
    const expJun = await app.inject({
      method: "GET",
      url: "/api/v1/reports/expenses?date_from=2026-06-01&date_to=2026-06-30",
      headers: { authorization: `Bearer ${tokA}` },
    });
    expect(expJun.statusCode).toBe(200);
    expect(expJun.json()).toMatchObject({
      total_amount: 200.25,
      count: 1,
      by_category: [{ category: "Fertilizer", total: 200.25 }],
      by_month: [{ category: "2026-06", total: 200.25 }],
    });

    // Crop health timeline & Farmer B isolation
    const tlA = await app.inject({
      method: "GET",
      url: `/api/v1/reports/crop-health/${cropA}`,
      headers: { authorization: `Bearer ${tokA}` },
    });
    expect(tlA.statusCode).toBe(200);
    expect(tlA.json().total_scans).toBe(1);
    expect(tlA.json().events).toHaveLength(6);

    // Farmer B empty overview & 404 on Farmer A's crop timeline
    const ovB = await app.inject({
      method: "GET",
      url: "/api/v1/reports/overview",
      headers: { authorization: `Bearer ${tokB}` },
    });
    expect(ovB.statusCode).toBe(200);
    expect(ovB.json().total_farms).toBe(0);
    expect(ovB.json().total_expenses).toBe(0);
    expect((await app.inject({ method: "GET", url: `/api/v1/reports/crop-health/${cropA}`, headers: { authorization: `Bearer ${tokB}` } })).statusCode).toBe(404);
    expect((await app.inject({ method: "GET", url: `/api/v1/reports/crop-health/${deletedCropA}`, headers: { authorization: `Bearer ${tokA}` } })).statusCode).toBe(404);

    // /reports/scans returns owner-scoped scans
    const scansA = await app.inject({
      method: "GET",
      url: `/api/v1/reports/scans?farm_id=${farmA}`,
      headers: { authorization: `Bearer ${tokA}` },
    });
    expect(scansA.statusCode).toBe(200);
    expect(scansA.json()).toHaveLength(1);
  });

  it("enforces published disease + approved advisory visibility, language filtering, and hides draft/under_review/archived/unpublished content", async () => {
    const advisoryRepo = new MemAdvisoryRepo();
    const pubApprovedId = crypto.randomUUID();
    const unpubDiseaseId = crypto.randomUUID();
    const draftId = crypto.randomUUID();
    const reviewId = crypto.randomUUID();
    const archivedId = crypto.randomUUID();
    const mrApprovedId = crypto.randomUUID();

    const base = {
      disease_id: crypto.randomUUID(),
      disease_name: "Early Blight",
      symptoms: "Target-like spots",
      prevention: "Crop rotation",
      safety_note: "Consult local agronomist",
      region: "Maharashtra",
      source_url: "https://example.org",
      reviewed_by: "Agronomist",
      reviewed_at: "2026-06-01T00:00:00.000Z",
      updated_at: "2026-06-01T00:00:00.000Z",
      admin_notes: "INTERNAL_ADMIN_ONLY",
    };

    advisoryRepo.rows.push(
      { ...base, id: pubApprovedId, crop_name: "Tomato", title: "Tomato Blight Guide", content: "Remove infected leaves.", review_status: "approved", language: "en", is_published: true },
      { ...base, id: mrApprovedId, crop_name: "Tomato", title: "टोमॅटो करपा मार्गदर्शन", content: "रोगग्रस्त पाने काढा.", review_status: "approved", language: "mr", is_published: true },
      { ...base, id: unpubDiseaseId, crop_name: "Tomato", title: "Unpublished Disease", content: "Hidden", review_status: "approved", language: "en", is_published: false },
      { ...base, id: draftId, crop_name: "Tomato", title: "Draft Advisory", content: "Hidden", review_status: "draft", language: "en", is_published: true },
      { ...base, id: reviewId, crop_name: "Tomato", title: "Under Review", content: "Hidden", review_status: "under_review", language: "en", is_published: true },
      { ...base, id: archivedId, crop_name: "Tomato", title: "Archived", content: "Hidden", review_status: "archived", language: "en", is_published: true },
    );

    const app = await buildApp({
      config: loadConfig({ NODE_ENV: "test", SUPABASE_JWT_SECRET: JWT_SECRET }),
      advisoryRepo,
    });

    const enList = await app.inject({ method: "GET", url: "/api/v1/advisories?language=en" });
    expect(enList.statusCode).toBe(200);
    expect(enList.json()).toHaveLength(1);
    expect(enList.json()[0].id).toBe(pubApprovedId);
    expect(JSON.stringify(enList.json())).not.toContain("INTERNAL_ADMIN_ONLY");

    const mrList = await app.inject({ method: "GET", url: "/api/v1/advisories?language=mr&crop_name=tomato" });
    expect(mrList.statusCode).toBe(200);
    expect(mrList.json()).toHaveLength(1);
    expect(mrList.json()[0].id).toBe(mrApprovedId);

    const emptyHi = await app.inject({ method: "GET", url: "/api/v1/advisories?language=hi" });
    expect(emptyHi.statusCode).toBe(200);
    expect(emptyHi.json()).toEqual([]);

    // Detail route visibility & UUID validation
    expect((await app.inject({ method: "GET", url: `/api/v1/advisories/${pubApprovedId}` })).statusCode).toBe(200);
    expect((await app.inject({ method: "GET", url: `/api/v1/advisories/${unpubDiseaseId}` })).statusCode).toBe(404);
    expect((await app.inject({ method: "GET", url: `/api/v1/advisories/${draftId}` })).statusCode).toBe(404);
    expect((await app.inject({ method: "GET", url: `/api/v1/advisories/${reviewId}` })).statusCode).toBe(404);
    expect((await app.inject({ method: "GET", url: `/api/v1/advisories/${archivedId}` })).statusCode).toBe(404);
    expect((await app.inject({ method: "GET", url: "/api/v1/advisories/not-a-uuid" })).statusCode).toBe(422);
  });

  it("paginates across >1000 rows with fetchAllPages so Supabase row limits cannot truncate totals", async () => {
    const totalRows = 2500;
    const dataset = Array.from({ length: totalRows }, (_, i) => ({ id: i + 1 }));
    let pageCalls = 0;

    const fetched = await fetchAllPages<{ id: number }>(() => ({
      async range(from: number, to: number) {
        pageCalls += 1;
        return { data: dataset.slice(from, to + 1), error: null };
      },
    }));

    expect(fetched).toHaveLength(totalRows);
    expect(pageCalls).toBe(3); // 1000 + 1000 + 500
    expect(fetched[0].id).toBe(1);
    expect(fetched[2499].id).toBe(2500);
  });

  it("computes multi-year, multi-month, boundary-date, and decimal expense aggregations accurately", async () => {
    const db: StoreData = {
      farms: [],
      plots: [],
      crops: [],
      scans: [],
      diary: [],
      followUps: [],
      expenses: [
        { id: "1", owner_id: FARMER_A, crop_id: null, category: "Seeds", amount: 100.1, currency: "INR", expense_date: "2025-12-31", notes: null },
        { id: "2", owner_id: FARMER_A, crop_id: null, category: "Seeds", amount: 200.2, currency: "INR", expense_date: "2026-01-01", notes: null },
        { id: "3", owner_id: FARMER_A, crop_id: null, category: "Labor", amount: 300.33, currency: "INR", expense_date: "2026-01-15", notes: null },
        { id: "4", owner_id: FARMER_A, crop_id: null, category: "Irrigation", amount: 50.07, currency: "INR", expense_date: "2026-02-01", notes: null },
      ],
    };

    const app = await buildApp({
      config: loadConfig({ NODE_ENV: "test", SUPABASE_JWT_SECRET: JWT_SECRET }),
      reportsRepo: new MemReportsRepo(db),
      scanRepo: new StubScanRepo([]),
      cropRepo: new StubCropRepo([]),
      storageService: new StubStorage(),
      advisoryRepo: new MemAdvisoryRepo(),
    });
    const tokA = await signJwt(FARMER_A);

    // Inclusive boundary test: 2026-01-01 .. 2026-01-15
    const janRes = await app.inject({
      method: "GET",
      url: "/api/v1/reports/expenses?date_from=2026-01-01&date_to=2026-01-15",
      headers: { authorization: `Bearer ${tokA}` },
    });
    expect(janRes.statusCode).toBe(200);
    expect(janRes.json()).toEqual({
      total_amount: 500.53,
      currency: "INR",
      count: 2,
      by_category: [
        { category: "Labor", total: 300.33 },
        { category: "Seeds", total: 200.2 },
      ],
      by_month: [{ category: "2026-01", total: 500.53 }],
    });

    // Multi-year full summary: category sum === monthly sum === total_amount
    const allRes = await app.inject({
      method: "GET",
      url: "/api/v1/reports/expenses",
      headers: { authorization: `Bearer ${tokA}` },
    });
    expect(allRes.statusCode).toBe(200);
    const body = allRes.json();
    expect(body.total_amount).toBe(650.7);
    expect(body.count).toBe(4);
    expect(body.by_month).toEqual([
      { category: "2025-12", total: 100.1 },
      { category: "2026-01", total: 500.53 },
      { category: "2026-02", total: 50.07 },
    ]);
  });
});
