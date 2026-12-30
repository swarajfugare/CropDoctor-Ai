import { SignJWT } from "jose";
import { describe, expect, it } from "vitest";
import { buildApp } from "../src/app.js";
import { loadConfig } from "../src/config/env.js";
import { CropRecord, CropRepository } from "../src/repositories/cropRepo.js";
import {
  DiaryRecord,
  DiaryRepository,
  ExpenseRecord,
  ExpenseRepository,
  FollowUpRecord,
  FollowUpRepository,
  SupabaseDiaryRepository,
  SupabaseExpenseRepository,
  SupabaseFollowUpRepository,
} from "../src/repositories/farmerOpsRepo.js";
import { FarmRecord, FarmRepository } from "../src/repositories/farmRepo.js";
import { PlotRecord, PlotRepository } from "../src/repositories/plotRepo.js";
import { ProfileRecord, ProfileRepository } from "../src/repositories/profileRepo.js";
import {
  CropCreateInput,
  CropUpdateInput,
  DiaryCreateInput,
  DiaryUpdateInput,
  ExpenseCreateInput,
  ExpenseUpdateInput,
  FarmCreateInput,
  FarmUpdateInput,
  FollowUpCreateInput,
  FollowUpUpdateInput,
  PlotCreateInput,
  PlotUpdateInput,
  ProfileUpdateInput,
} from "../src/schemas/api.js";
import { NotFoundError, throwSupabaseDbError } from "../src/utils/errors.js";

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

class MemProfileRepo implements ProfileRepository {
  async getById(userId: string): Promise<ProfileRecord | null> {
    const now = new Date().toISOString();
    return {
      id: userId,
      full_name: "Farmer",
      phone: null,
      preferred_language: "mr",
      role: "farmer",
      district: null,
      state: null,
      is_active: true,
      created_at: now,
      updated_at: now,
    };
  }
  async update(userId: string, _t: string, _u: ProfileUpdateInput): Promise<ProfileRecord> {
    return (await this.getById(userId))!;
  }
}

class MemFarmRepo implements FarmRepository {
  items = new Map<string, FarmRecord>();
  async listByOwner(ownerId: string) {
    return [...this.items.values()].filter((f) => f.owner_id === ownerId && !f.deleted_at);
  }
  async getByIdAndOwner(id: string, ownerId: string) {
    const f = this.items.get(id);
    return f && f.owner_id === ownerId && !f.deleted_at ? f : null;
  }
  async create(ownerId: string, _t: string, input: FarmCreateInput) {
    const now = new Date().toISOString();
    const rec: FarmRecord = {
      id: crypto.randomUUID(),
      owner_id: ownerId,
      name: input.name,
      village: input.village ?? null,
      district: input.district ?? null,
      state: input.state ?? null,
      approximate_location: input.approximate_location ?? null,
      area: input.area ?? null,
      area_unit: input.area_unit ?? "acre",
      created_at: now,
      updated_at: now,
    };
    this.items.set(rec.id, rec);
    return rec;
  }
  async update(id: string, ownerId: string, _t: string, updates: FarmUpdateInput) {
    const f = await this.getByIdAndOwner(id, ownerId);
    if (!f) throw new NotFoundError("Farm");
    const next = { ...f, ...updates, updated_at: new Date().toISOString() };
    this.items.set(id, next);
    return next;
  }
  async softDelete(id: string, ownerId: string) {
    const f = await this.getByIdAndOwner(id, ownerId);
    if (!f) throw new NotFoundError("Farm");
    this.items.set(id, { ...f, deleted_at: new Date().toISOString() });
  }
}

class MemPlotRepo implements PlotRepository {
  items = new Map<string, PlotRecord>();
  async listByFarmAndOwner(farmId: string, ownerId: string) {
    return [...this.items.values()].filter(
      (p) => p.farm_id === farmId && p.owner_id === ownerId && !p.deleted_at,
    );
  }
  async getByIdAndOwner(plotId: string, ownerId: string) {
    const p = this.items.get(plotId);
    return p && p.owner_id === ownerId && !p.deleted_at ? p : null;
  }
  async create(farmId: string, ownerId: string, _t: string, input: PlotCreateInput) {
    const now = new Date().toISOString();
    const rec: PlotRecord = {
      id: crypto.randomUUID(),
      farm_id: farmId,
      owner_id: ownerId,
      name: input.name,
      area: input.area ?? null,
      area_unit: input.area_unit ?? "acre",
      soil_type: input.soil_type ?? null,
      irrigation_type: input.irrigation_type ?? null,
      created_at: now,
      updated_at: now,
    };
    this.items.set(rec.id, rec);
    return rec;
  }
  async update(plotId: string, ownerId: string, _t: string, updates: PlotUpdateInput) {
    const p = await this.getByIdAndOwner(plotId, ownerId);
    if (!p) throw new NotFoundError("Plot");
    const next = { ...p, ...updates, updated_at: new Date().toISOString() };
    this.items.set(plotId, next);
    return next;
  }
  async softDelete(plotId: string, ownerId: string) {
    const p = await this.getByIdAndOwner(plotId, ownerId);
    if (!p) throw new NotFoundError("Plot");
    this.items.set(plotId, { ...p, deleted_at: new Date().toISOString() });
  }
}

class MemCropRepo implements CropRepository {
  items = new Map<string, CropRecord>();
  async listByPlotAndOwner(plotId: string, ownerId: string) {
    return [...this.items.values()].filter(
      (c) => c.plot_id === plotId && c.owner_id === ownerId && !c.deleted_at,
    );
  }
  async getByIdAndOwner(cropId: string, ownerId: string) {
    const c = this.items.get(cropId);
    return c && c.owner_id === ownerId && !c.deleted_at ? c : null;
  }
  async create(plotId: string, ownerId: string, _t: string, input: CropCreateInput) {
    const now = new Date().toISOString();
    const rec: CropRecord = {
      id: crypto.randomUUID(),
      plot_id: plotId,
      owner_id: ownerId,
      crop_name: input.crop_name,
      variety: input.variety ?? null,
      sowing_date: input.sowing_date ?? null,
      current_stage: input.current_stage ?? null,
      status: input.status ?? "active",
      created_at: now,
      updated_at: now,
    };
    this.items.set(rec.id, rec);
    return rec;
  }
  async update(cropId: string, ownerId: string, _t: string, updates: CropUpdateInput) {
    const c = await this.getByIdAndOwner(cropId, ownerId);
    if (!c) throw new NotFoundError("Crop");
    const next = { ...c, ...updates, updated_at: new Date().toISOString() };
    this.items.set(cropId, next);
    return next;
  }
  async softDelete(cropId: string, ownerId: string) {
    const c = await this.getByIdAndOwner(cropId, ownerId);
    if (!c) throw new NotFoundError("Crop");
    this.items.set(cropId, { ...c, deleted_at: new Date().toISOString() });
  }
}

class MemDiaryRepo implements DiaryRepository {
  items = new Map<string, DiaryRecord>();
  async listByOwner(
    ownerId: string,
    _t: string,
    filters: { farm_id?: string; crop_id?: string; date_from?: string; date_to?: string },
  ) {
    return [...this.items.values()].filter((d) => {
      if (d.owner_id !== ownerId) return false;
      if (filters.farm_id && d.farm_id !== filters.farm_id) return false;
      if (filters.crop_id && d.crop_id !== filters.crop_id) return false;
      if (filters.date_from && d.activity_date < filters.date_from) return false;
      if (filters.date_to && d.activity_date > filters.date_to) return false;
      return true;
    });
  }
  async create(ownerId: string, _t: string, input: DiaryCreateInput) {
    const now = new Date().toISOString();
    const rec: DiaryRecord = {
      id: crypto.randomUUID(),
      owner_id: ownerId,
      farm_id: input.farm_id,
      plot_id: input.plot_id ?? null,
      crop_id: input.crop_id ?? null,
      activity_type: input.activity_type,
      notes: input.notes ?? null,
      activity_date: input.activity_date,
      created_at: now,
      updated_at: now,
    };
    this.items.set(rec.id, rec);
    return rec;
  }
  async update(id: string, ownerId: string, _t: string, updates: DiaryUpdateInput) {
    const d = this.items.get(id);
    if (!d || d.owner_id !== ownerId) throw new NotFoundError("Diary entry");
    const next = { ...d, ...updates, updated_at: new Date().toISOString() };
    this.items.set(id, next);
    return next;
  }
  async delete(id: string, ownerId: string) {
    const d = this.items.get(id);
    if (!d || d.owner_id !== ownerId) throw new NotFoundError("Diary entry");
    this.items.delete(id);
  }
}

class MemExpenseRepo implements ExpenseRepository {
  items = new Map<string, ExpenseRecord>();
  async listByOwner(
    ownerId: string,
    _t: string,
    filters: {
      farm_id?: string;
      crop_id?: string;
      category?: string;
      date_from?: string;
      date_to?: string;
    },
  ) {
    return [...this.items.values()].filter((e) => {
      if (e.owner_id !== ownerId) return false;
      if (filters.farm_id && e.farm_id !== filters.farm_id) return false;
      if (filters.crop_id && e.crop_id !== filters.crop_id) return false;
      if (filters.category && e.category !== filters.category) return false;
      if (filters.date_from && e.expense_date < filters.date_from) return false;
      if (filters.date_to && e.expense_date > filters.date_to) return false;
      return true;
    });
  }
  async create(ownerId: string, _t: string, input: ExpenseCreateInput) {
    const now = new Date().toISOString();
    const rec: ExpenseRecord = {
      id: crypto.randomUUID(),
      owner_id: ownerId,
      farm_id: input.farm_id,
      crop_id: input.crop_id ?? null,
      category: input.category,
      amount: input.amount,
      currency: input.currency ?? "INR",
      expense_date: input.expense_date,
      notes: input.notes ?? null,
      created_at: now,
      updated_at: now,
    };
    this.items.set(rec.id, rec);
    return rec;
  }
  async update(id: string, ownerId: string, _t: string, updates: ExpenseUpdateInput) {
    const e = this.items.get(id);
    if (!e || e.owner_id !== ownerId) throw new NotFoundError("Expense");
    const next = { ...e, ...updates, updated_at: new Date().toISOString() };
    this.items.set(id, next);
    return next;
  }
  async delete(id: string, ownerId: string) {
    const e = this.items.get(id);
    if (!e || e.owner_id !== ownerId) throw new NotFoundError("Expense");
    this.items.delete(id);
  }
}

class MemFollowUpRepo implements FollowUpRepository {
  items = new Map<string, FollowUpRecord>();
  async listByOwner(ownerId: string, _t: string, cropId?: string) {
    return [...this.items.values()].filter(
      (f) => f.owner_id === ownerId && (!cropId || f.crop_id === cropId),
    );
  }
  async create(ownerId: string, _t: string, input: FollowUpCreateInput) {
    const now = new Date().toISOString();
    const rec: FollowUpRecord = {
      id: crypto.randomUUID(),
      owner_id: ownerId,
      crop_id: input.crop_id,
      scan_id: input.scan_id ?? null,
      image_path: null,
      notes: input.notes ?? null,
      observed_status: input.observed_status ?? "monitoring",
      created_at: now,
      updated_at: now,
    };
    this.items.set(rec.id, rec);
    return rec;
  }
  async update(id: string, ownerId: string, _t: string, updates: FollowUpUpdateInput) {
    const f = this.items.get(id);
    if (!f || f.owner_id !== ownerId) throw new NotFoundError("Follow-up");
    const next = { ...f, ...updates, updated_at: new Date().toISOString() };
    this.items.set(id, next);
    return next;
  }
  async delete(id: string, ownerId: string) {
    const f = this.items.get(id);
    if (!f || f.owner_id !== ownerId) throw new NotFoundError("Follow-up");
    this.items.delete(id);
  }
}

async function createTestContext() {
  const cfg = loadConfig({ NODE_ENV: "test", SUPABASE_JWT_SECRET: JWT_SECRET });
  const app = await buildApp({
    config: cfg,
    profileRepo: new MemProfileRepo(),
    farmRepo: new MemFarmRepo(),
    plotRepo: new MemPlotRepo(),
    cropRepo: new MemCropRepo(),
    diaryRepo: new MemDiaryRepo(),
    expenseRepo: new MemExpenseRepo(),
    followUpRepo: new MemFollowUpRepo(),
  });
  const tokA = await signJwt(FARMER_A);
  const tokB = await signJwt(FARMER_B);
  return { app, cfg, tokA, tokB };
}

async function seedHierarchy(app: Awaited<ReturnType<typeof buildApp>>, tok: string) {
  const farmRes = await app.inject({
    method: "POST",
    url: "/api/v1/farms",
    headers: { authorization: `Bearer ${tok}` },
    payload: { name: "Farm A" },
  });
  const farmId = farmRes.json().id as string;
  const plotRes = await app.inject({
    method: "POST",
    url: `/api/v1/farms/${farmId}/plots`,
    headers: { authorization: `Bearer ${tok}` },
    payload: { name: "North Plot", area: 2.5, soil_type: "Black" },
  });
  const plotId = plotRes.json().id as string;
  const cropRes = await app.inject({
    method: "POST",
    url: `/api/v1/plots/${plotId}/crops`,
    headers: { authorization: `Bearer ${tok}` },
    payload: { crop_name: "Tomato", sowing_date: "2026-06-15" },
  });
  const cropId = cropRes.json().id as string;
  return { farmId, plotId, cropId };
}

describe("Phase 7.8.1 Plots, Crops, Diary, Expenses & Follow-ups Verification", () => {
  it("rejects unauthenticated requests with 401 across all five resource groups", async () => {
    const { app } = await createTestContext();
    const id = crypto.randomUUID();
    const routes: Array<[string, string]> = [
      ["GET", `/api/v1/farms/${id}/plots`],
      ["POST", `/api/v1/farms/${id}/plots`],
      ["GET", `/api/v1/plots/${id}`],
      ["PUT", `/api/v1/plots/${id}`],
      ["DELETE", `/api/v1/plots/${id}`],
      ["GET", `/api/v1/plots/${id}/crops`],
      ["POST", `/api/v1/plots/${id}/crops`],
      ["GET", `/api/v1/crops/${id}`],
      ["PUT", `/api/v1/crops/${id}`],
      ["DELETE", `/api/v1/crops/${id}`],
      ["GET", "/api/v1/diary"],
      ["POST", "/api/v1/diary"],
      ["PUT", `/api/v1/diary/${id}`],
      ["DELETE", `/api/v1/diary/${id}`],
      ["GET", "/api/v1/expenses"],
      ["POST", "/api/v1/expenses"],
      ["PUT", `/api/v1/expenses/${id}`],
      ["DELETE", `/api/v1/expenses/${id}`],
      ["GET", "/api/v1/follow-ups"],
      ["POST", "/api/v1/follow-ups"],
      ["PUT", `/api/v1/follow-ups/${id}`],
      ["DELETE", `/api/v1/follow-ups/${id}`],
    ];
    for (const [method, url] of routes) {
      const res = await app.inject({ method: method as "GET", url });
      expect(res.statusCode).toBe(401);
    }
  });

  it("rejects invalid UUIDs in path and query parameters with 422", async () => {
    const { app, tokA } = await createTestContext();
    const auth = { authorization: `Bearer ${tokA}` };
    const urls = [
      ["GET", "/api/v1/farms/bad-uuid/plots"],
      ["GET", "/api/v1/plots/bad-uuid"],
      ["PUT", "/api/v1/plots/bad-uuid"],
      ["DELETE", "/api/v1/plots/bad-uuid"],
      ["GET", "/api/v1/plots/bad-uuid/crops"],
      ["GET", "/api/v1/crops/bad-uuid"],
      ["PUT", "/api/v1/crops/bad-uuid"],
      ["DELETE", "/api/v1/crops/bad-uuid"],
      ["GET", "/api/v1/diary?farm_id=bad-uuid"],
      ["GET", "/api/v1/diary?crop_id=bad-uuid"],
      ["PUT", "/api/v1/diary/bad-uuid"],
      ["DELETE", "/api/v1/diary/bad-uuid"],
      ["GET", "/api/v1/expenses?farm_id=bad-uuid"],
      ["GET", "/api/v1/expenses?crop_id=bad-uuid"],
      ["PUT", "/api/v1/expenses/bad-uuid"],
      ["DELETE", "/api/v1/expenses/bad-uuid"],
      ["GET", "/api/v1/follow-ups?crop_id=bad-uuid"],
      ["PUT", "/api/v1/follow-ups/bad-uuid"],
      ["DELETE", "/api/v1/follow-ups/bad-uuid"],
    ] as const;
    for (const [method, url] of urls) {
      const res = await app.inject({ method, url, headers: auth });
      expect(res.statusCode).toBe(422);
    }
  });

  it("enforces Farmer A vs Farmer B GET, POST parent, PUT, and DELETE isolation", async () => {
    const { app, tokA, tokB } = await createTestContext();
    const { farmId, plotId, cropId } = await seedHierarchy(app, tokA);

    const diaryRes = await app.inject({
      method: "POST",
      url: "/api/v1/diary",
      headers: { authorization: `Bearer ${tokA}` },
      payload: {
        farm_id: farmId,
        plot_id: plotId,
        crop_id: cropId,
        activity_type: "Irrigation",
        activity_date: "2026-06-20",
      },
    });
    const diaryId = diaryRes.json().id as string;

    const expRes = await app.inject({
      method: "POST",
      url: "/api/v1/expenses",
      headers: { authorization: `Bearer ${tokA}` },
      payload: {
        farm_id: farmId,
        crop_id: cropId,
        category: "Seeds",
        amount: 250.5,
        expense_date: "2026-06-18",
      },
    });
    const expId = expRes.json().id as string;

    const fuRes = await app.inject({
      method: "POST",
      url: "/api/v1/follow-ups",
      headers: { authorization: `Bearer ${tokA}` },
      payload: { crop_id: cropId, notes: "Initial check" },
    });
    const fuId = fuRes.json().id as string;

    // Farmer B GET isolation
    expect((await app.inject({ method: "GET", url: `/api/v1/farms/${farmId}/plots`, headers: { authorization: `Bearer ${tokB}` } })).statusCode).toBe(404);
    expect((await app.inject({ method: "GET", url: `/api/v1/plots/${plotId}`, headers: { authorization: `Bearer ${tokB}` } })).statusCode).toBe(404);
    expect((await app.inject({ method: "GET", url: `/api/v1/plots/${plotId}/crops`, headers: { authorization: `Bearer ${tokB}` } })).statusCode).toBe(404);
    expect((await app.inject({ method: "GET", url: `/api/v1/crops/${cropId}`, headers: { authorization: `Bearer ${tokB}` } })).statusCode).toBe(404);
    expect((await app.inject({ method: "GET", url: "/api/v1/diary", headers: { authorization: `Bearer ${tokB}` } })).json()).toEqual([]);
    expect((await app.inject({ method: "GET", url: "/api/v1/expenses", headers: { authorization: `Bearer ${tokB}` } })).json()).toEqual([]);
    expect((await app.inject({ method: "GET", url: "/api/v1/follow-ups", headers: { authorization: `Bearer ${tokB}` } })).json()).toEqual([]);

    // Farmer B POST under Farmer A's parent resources -> 404
    expect((await app.inject({ method: "POST", url: `/api/v1/farms/${farmId}/plots`, headers: { authorization: `Bearer ${tokB}` }, payload: { name: "Steal" } })).statusCode).toBe(404);
    expect((await app.inject({ method: "POST", url: `/api/v1/plots/${plotId}/crops`, headers: { authorization: `Bearer ${tokB}` }, payload: { crop_name: "Steal" } })).statusCode).toBe(404);
    expect((await app.inject({ method: "POST", url: "/api/v1/diary", headers: { authorization: `Bearer ${tokB}` }, payload: { farm_id: farmId, activity_type: "Steal", activity_date: "2026-06-20" } })).statusCode).toBe(404);
    expect((await app.inject({ method: "POST", url: "/api/v1/expenses", headers: { authorization: `Bearer ${tokB}` }, payload: { farm_id: farmId, category: "Steal", amount: 10, expense_date: "2026-06-20" } })).statusCode).toBe(404);
    expect((await app.inject({ method: "POST", url: "/api/v1/follow-ups", headers: { authorization: `Bearer ${tokB}` }, payload: { crop_id: cropId, notes: "Steal" } })).statusCode).toBe(404);

    // Farmer B PUT isolation -> 404
    expect((await app.inject({ method: "PUT", url: `/api/v1/plots/${plotId}`, headers: { authorization: `Bearer ${tokB}` }, payload: { name: "Hacked" } })).statusCode).toBe(404);
    expect((await app.inject({ method: "PUT", url: `/api/v1/crops/${cropId}`, headers: { authorization: `Bearer ${tokB}` }, payload: { crop_name: "Hacked" } })).statusCode).toBe(404);
    expect((await app.inject({ method: "PUT", url: `/api/v1/diary/${diaryId}`, headers: { authorization: `Bearer ${tokB}` }, payload: { notes: "Hacked" } })).statusCode).toBe(404);
    expect((await app.inject({ method: "PUT", url: `/api/v1/expenses/${expId}`, headers: { authorization: `Bearer ${tokB}` }, payload: { amount: 1 } })).statusCode).toBe(404);
    expect((await app.inject({ method: "PUT", url: `/api/v1/follow-ups/${fuId}`, headers: { authorization: `Bearer ${tokB}` }, payload: { observed_status: "resolved" } })).statusCode).toBe(404);

    // Farmer B DELETE isolation -> 404
    expect((await app.inject({ method: "DELETE", url: `/api/v1/plots/${plotId}`, headers: { authorization: `Bearer ${tokB}` } })).statusCode).toBe(404);
    expect((await app.inject({ method: "DELETE", url: `/api/v1/crops/${cropId}`, headers: { authorization: `Bearer ${tokB}` } })).statusCode).toBe(404);
    expect((await app.inject({ method: "DELETE", url: `/api/v1/diary/${diaryId}`, headers: { authorization: `Bearer ${tokB}` } })).statusCode).toBe(404);
    expect((await app.inject({ method: "DELETE", url: `/api/v1/expenses/${expId}`, headers: { authorization: `Bearer ${tokB}` } })).statusCode).toBe(404);
    expect((await app.inject({ method: "DELETE", url: `/api/v1/follow-ups/${fuId}`, headers: { authorization: `Bearer ${tokB}` } })).statusCode).toBe(404);

    // Rejects client-supplied owner_id in strict body schemas -> 422
    expect((await app.inject({ method: "POST", url: `/api/v1/farms/${farmId}/plots`, headers: { authorization: `Bearer ${tokA}` }, payload: { name: "P2", owner_id: FARMER_B } })).statusCode).toBe(422);
  });

  it("validates date filtering, calendar dates, inverted ranges, decimal precision, and observed_status", async () => {
    const { app, tokA } = await createTestContext();
    const { farmId, cropId } = await seedHierarchy(app, tokA);
    const auth = { authorization: `Bearer ${tokA}` };

    await app.inject({
      method: "POST",
      url: "/api/v1/diary",
      headers: auth,
      payload: { farm_id: farmId, activity_type: "Sowing", activity_date: "2026-06-10" },
    });
    await app.inject({
      method: "POST",
      url: "/api/v1/diary",
      headers: auth,
      payload: { farm_id: farmId, activity_type: "Fertilizer", activity_date: "2026-06-25" },
    });

    const filtered = await app.inject({
      method: "GET",
      url: "/api/v1/diary?date_from=2026-06-15&date_to=2026-06-30",
      headers: auth,
    });
    expect(filtered.statusCode).toBe(200);
    expect(filtered.json()).toHaveLength(1);
    expect(filtered.json()[0].activity_type).toBe("Fertilizer");

    // Inverted date ranges & invalid query/body calendar dates -> 422
    expect((await app.inject({ method: "GET", url: "/api/v1/diary?date_from=2026-07-01&date_to=2026-06-01", headers: auth })).statusCode).toBe(422);
    expect((await app.inject({ method: "GET", url: "/api/v1/diary?date_from=not-a-date", headers: auth })).statusCode).toBe(422);
    expect((await app.inject({ method: "GET", url: "/api/v1/expenses?date_to=2026-02-30", headers: auth })).statusCode).toBe(422);
    expect((await app.inject({ method: "GET", url: "/api/v1/expenses?date_from=2026-07-01&date_to=2026-06-01", headers: auth })).statusCode).toBe(422);
    expect((await app.inject({ method: "POST", url: "/api/v1/diary", headers: auth, payload: { farm_id: farmId, activity_type: "Bad", activity_date: "2026-02-30" } })).statusCode).toBe(422);

    // Expense decimal validation
    expect((await app.inject({ method: "POST", url: "/api/v1/expenses", headers: auth, payload: { farm_id: farmId, category: "Seeds", amount: 120.123, expense_date: "2026-06-18" } })).statusCode).toBe(422);
    expect((await app.inject({ method: "POST", url: "/api/v1/expenses", headers: auth, payload: { farm_id: farmId, category: "Seeds", amount: -10, expense_date: "2026-06-18" } })).statusCode).toBe(422);
    expect((await app.inject({ method: "POST", url: "/api/v1/expenses", headers: auth, payload: { farm_id: farmId, category: "Seeds", amount: 450.75, expense_date: "2026-06-18" } })).statusCode).toBe(201);

    // Invalid observed_status -> 422
    expect((await app.inject({ method: "POST", url: "/api/v1/follow-ups", headers: auth, payload: { crop_id: cropId, observed_status: "cured" } })).statusCode).toBe(422);
  });

  it("hides soft-deleted plots and crops from subsequent reads, updates, and deletes", async () => {
    const { app, tokA } = await createTestContext();
    const { farmId, plotId, cropId } = await seedHierarchy(app, tokA);
    const auth = { authorization: `Bearer ${tokA}` };

    expect((await app.inject({ method: "DELETE", url: `/api/v1/crops/${cropId}`, headers: auth })).statusCode).toBe(204);
    expect((await app.inject({ method: "GET", url: `/api/v1/crops/${cropId}`, headers: auth })).statusCode).toBe(404);
    expect((await app.inject({ method: "GET", url: `/api/v1/plots/${plotId}/crops`, headers: auth })).json()).toEqual([]);
    expect((await app.inject({ method: "PUT", url: `/api/v1/crops/${cropId}`, headers: auth, payload: { crop_name: "Updated" } })).statusCode).toBe(404);
    expect((await app.inject({ method: "DELETE", url: `/api/v1/crops/${cropId}`, headers: auth })).statusCode).toBe(404);

    expect((await app.inject({ method: "DELETE", url: `/api/v1/plots/${plotId}`, headers: auth })).statusCode).toBe(204);
    expect((await app.inject({ method: "GET", url: `/api/v1/plots/${plotId}`, headers: auth })).statusCode).toBe(404);
    expect((await app.inject({ method: "GET", url: `/api/v1/farms/${farmId}/plots`, headers: auth })).json()).toEqual([]);
    expect((await app.inject({ method: "PUT", url: `/api/v1/plots/${plotId}`, headers: auth, payload: { name: "Updated" } })).statusCode).toBe(404);
    expect((await app.inject({ method: "DELETE", url: `/api/v1/plots/${plotId}`, headers: auth })).statusCode).toBe(404);
  });

  it("reflects production migration 0004 absence: duplicate client_record_id POSTs create distinct records", async () => {
    const { app, cfg, tokA } = await createTestContext();
    // Confirm production Supabase repositories do not implement getByClientRecordId without migration 0004
    expect((new SupabaseDiaryRepository(cfg) as DiaryRepository).getByClientRecordId).toBeUndefined();
    expect((new SupabaseExpenseRepository(cfg) as ExpenseRepository).getByClientRecordId).toBeUndefined();
    expect((new SupabaseFollowUpRepository(cfg) as FollowUpRepository).getByClientRecordId).toBeUndefined();

    const { farmId, cropId } = await seedHierarchy(app, tokA);
    const auth = { authorization: `Bearer ${tokA}` };
    const cid = crypto.randomUUID();

    const d1 = await app.inject({
      method: "POST",
      url: "/api/v1/diary",
      headers: auth,
      payload: { farm_id: farmId, crop_id: cropId, client_record_id: cid, activity_type: "Irrigation", activity_date: "2026-06-20" },
    });
    const d2 = await app.inject({
      method: "POST",
      url: "/api/v1/diary",
      headers: auth,
      payload: { farm_id: farmId, crop_id: cropId, client_record_id: cid, activity_type: "Irrigation", activity_date: "2026-06-20" },
    });
    expect(d1.statusCode).toBe(201);
    expect(d2.statusCode).toBe(201);
    expect(d1.json().id).not.toBe(d2.json().id);
  });

  it("returns structured DATABASE_ERROR without secret leakage on farmer 42501 permission failure", async () => {
    const cfg = loadConfig({ NODE_ENV: "test", SUPABASE_JWT_SECRET: JWT_SECRET });
    const failingFarmRepo: FarmRepository = {
      async listByOwner() {
        throwSupabaseDbError("farms", "select", { message: "permission denied for table farms", code: "42501" });
      },
      async getByIdAndOwner() {
        return null;
      },
      async create() {
        throw new Error("unused");
      },
      async update() {
        throw new Error("unused");
      },
      async softDelete() {},
    };
    const app = await buildApp({ config: cfg, farmRepo: failingFarmRepo });
    const res = await app.inject({
      method: "GET",
      url: "/api/v1/farms",
      headers: { authorization: `Bearer ${await signJwt(FARMER_A)}` },
    });
    expect(res.statusCode).toBe(500);
    expect(res.json().error.code).toBe("DATABASE_ERROR");
    expect(res.json().error.message).toContain("42501");
    expect(JSON.stringify(res.json())).not.toContain(JWT_SECRET);
  });
});
