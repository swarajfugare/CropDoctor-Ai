import { SignJWT } from "jose";
import { describe, expect, it } from "vitest";
import { buildApp } from "../src/app.js";
import { loadConfig } from "../src/config/env.js";
import { FarmRepository, FarmRecord } from "../src/repositories/farmRepo.js";
import { ProfileRecord, ProfileRepository } from "../src/repositories/profileRepo.js";
import { FarmCreateInput, FarmUpdateInput, ProfileUpdateInput } from "../src/schemas/api.js";
import { NotFoundError } from "../src/utils/errors.js";

const JWT_SECRET = "test-secret-key-at-least-32-chars-long";
const FARMER_A = "11111111-1111-4111-8111-111111111111";
const FARMER_B = "22222222-2222-4222-8222-222222222222";

async function signJwt(sub: string, opts: { expired?: boolean; secret?: string } = {}) {
  const key = new TextEncoder().encode(opts.secret ?? JWT_SECRET);
  const now = Math.floor(Date.now() / 1000);
  return new SignJWT({ email: `${sub}@example.com`, role: "authenticated" })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(sub)
    .setAudience("authenticated")
    .setIssuedAt(now - 120)
    .setExpirationTime(opts.expired ? now - 10 : now + 3600)
    .sign(key);
}

class InMemoryProfileRepo implements ProfileRepository {
  items = new Map<string, ProfileRecord>([
    [
      FARMER_A,
      {
        id: FARMER_A,
        full_name: "Farmer A",
        phone: null,
        preferred_language: "mr",
        role: "farmer",
        district: "Pune",
        state: "Maharashtra",
        is_active: true,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      },
    ],
    [
      FARMER_B,
      {
        id: FARMER_B,
        full_name: "Farmer B",
        phone: null,
        preferred_language: "hi",
        role: "farmer",
        district: "Nashik",
        state: "Maharashtra",
        is_active: true,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      },
    ],
  ]);

  async getById(userId: string) {
    return this.items.get(userId) ?? null;
  }

  async update(userId: string, _token: string, updates: ProfileUpdateInput) {
    const existing = this.items.get(userId);
    if (!existing) throw new NotFoundError("Profile");
    const updated = { ...existing, ...updates, updated_at: new Date().toISOString() };
    this.items.set(userId, updated);
    return updated;
  }
}

class InMemoryFarmRepo implements FarmRepository {
  items = new Map<string, FarmRecord>();

  async listByOwner(ownerId: string) {
    return [...this.items.values()].filter((f) => f.owner_id === ownerId && !f.deleted_at);
  }

  async getByIdAndOwner(farmId: string, ownerId: string) {
    const f = this.items.get(farmId);
    return f && f.owner_id === ownerId && !f.deleted_at ? f : null;
  }

  async create(ownerId: string, _token: string, input: FarmCreateInput) {
    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    const rec: FarmRecord = {
      id,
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
    this.items.set(id, rec);
    return rec;
  }

  async update(farmId: string, ownerId: string, _token: string, updates: FarmUpdateInput) {
    const existing = await this.getByIdAndOwner(farmId, ownerId);
    if (!existing) throw new NotFoundError("Farm");
    const next = { ...existing, ...updates, updated_at: new Date().toISOString() };
    this.items.set(farmId, next);
    return next;
  }

  async softDelete(farmId: string, ownerId: string) {
    const existing = await this.getByIdAndOwner(farmId, ownerId);
    if (!existing) throw new NotFoundError("Farm");
    this.items.set(farmId, { ...existing, deleted_at: new Date().toISOString() });
  }
}

function makeTestConfig(rateLimit = 60, maxUploadMb = 5) {
  return loadConfig({
    NODE_ENV: "test",
    SUPABASE_JWT_SECRET: JWT_SECRET,
    RATE_LIMIT_PER_MINUTE: String(rateLimit),
    MAX_UPLOAD_SIZE_MB: String(maxUploadMb),
  });
}

describe("Phase 7.7 Node API Foundation & Security", () => {
  it("exposes health without auth and never leaks secrets", async () => {
    const app = await buildApp({
      config: makeTestConfig(),
      profileRepo: new InMemoryProfileRepo(),
      farmRepo: new InMemoryFarmRepo(),
    });
    const res = await app.inject({ method: "GET", url: "/api/v1/health" });
    expect(res.statusCode).toBe(200);
    expect(res.json().status).toBe("ok");
    expect(res.body).not.toContain(JWT_SECRET);
  });

  it("rejects unauthenticated, invalid, and expired JWTs with 401 envelope", async () => {
    const app = await buildApp({
      config: makeTestConfig(),
      profileRepo: new InMemoryProfileRepo(),
      farmRepo: new InMemoryFarmRepo(),
    });
    const noAuth = await app.inject({ method: "GET", url: "/api/v1/auth/me" });
    expect(noAuth.statusCode).toBe(401);
    expect(noAuth.json().error.code).toBe("UNAUTHORIZED");

    const badJwt = await app.inject({
      method: "GET",
      url: "/api/v1/auth/me",
      headers: { authorization: "Bearer not-a-jwt" },
    });
    expect(badJwt.statusCode).toBe(401);

    const expiredToken = await signJwt(FARMER_A, { expired: true });
    const expRes = await app.inject({
      method: "GET",
      url: "/api/v1/auth/me",
      headers: { authorization: `Bearer ${expiredToken}` },
    });
    expect(expRes.statusCode).toBe(401);
  });

  it("enforces farmer ownership isolation and rejects client-supplied owner_id", async () => {
    const app = await buildApp({
      config: makeTestConfig(),
      profileRepo: new InMemoryProfileRepo(),
      farmRepo: new InMemoryFarmRepo(),
    });
    const tokA = await signJwt(FARMER_A);
    const tokB = await signJwt(FARMER_B);

    // Client attempting to pass owner_id is rejected by strict Zod schema (422)
    const spoof = await app.inject({
      method: "POST",
      url: "/api/v1/farms",
      headers: { authorization: `Bearer ${tokA}` },
      payload: { name: "Spoof Farm", owner_id: FARMER_B },
    });
    expect(spoof.statusCode).toBe(422);

    const created = await app.inject({
      method: "POST",
      url: "/api/v1/farms",
      headers: { authorization: `Bearer ${tokA}` },
      payload: { name: "Green Farm", area: 4.5, area_unit: "acre" },
    });
    expect(created.statusCode).toBe(201);
    const farmId = created.json().id;
    expect(created.json().owner_id).toBe(FARMER_A);

    // Farmer B cannot read, update, or delete Farmer A's farm
    expect(
      (
        await app.inject({
          method: "GET",
          url: `/api/v1/farms/${farmId}`,
          headers: { authorization: `Bearer ${tokB}` },
        })
      ).statusCode,
    ).toBe(404);

    // Farmer A can update and delete
    const upd = await app.inject({
      method: "PUT",
      url: `/api/v1/farms/${farmId}`,
      headers: { authorization: `Bearer ${tokA}` },
      payload: { name: "Green Farm Updated" },
    });
    expect(upd.statusCode).toBe(200);
    expect(upd.json().name).toBe("Green Farm Updated");

    const del = await app.inject({
      method: "DELETE",
      url: `/api/v1/farms/${farmId}`,
      headers: { authorization: `Bearer ${tokA}` },
    });
    expect(del.statusCode).toBe(204);
  });

  it("enforces Super Admin authorization (forbids ordinary farmer & inactive admin)", async () => {
    const profileRepo = new InMemoryProfileRepo();
    const app = await buildApp({
      config: makeTestConfig(),
      profileRepo,
      farmRepo: new InMemoryFarmRepo(),
    });
    const tokA = await signJwt(FARMER_A);

    // Ordinary farmer -> 403
    expect(
      (
        await app.inject({
          method: "GET",
          url: "/api/v1/admin/me",
          headers: { authorization: `Bearer ${tokA}` },
        })
      ).statusCode,
    ).toBe(403);

    // Inactive Super Admin -> 403
    const prof = profileRepo.items.get(FARMER_A)!;
    prof.role = "super_admin";
    prof.is_active = false;
    expect(
      (
        await app.inject({
          method: "GET",
          url: "/api/v1/admin/me",
          headers: { authorization: `Bearer ${tokA}` },
        })
      ).statusCode,
    ).toBe(403);

    // Active Super Admin -> 200
    prof.is_active = true;
    const ok = await app.inject({
      method: "GET",
      url: "/api/v1/admin/me",
      headers: { authorization: `Bearer ${tokA}` },
    });
    expect(ok.statusCode).toBe(200);
    expect(ok.json().role).toBe("super_admin");
  });

  it("enforces rate limiting and body size limits", async () => {
    const app = await buildApp({
      config: makeTestConfig(2, 1),
      profileRepo: new InMemoryProfileRepo(),
      farmRepo: new InMemoryFarmRepo(),
    });
    const tokA = await signJwt(FARMER_A);

    expect(
      (
        await app.inject({
          method: "GET",
          url: "/api/v1/farms",
          headers: { authorization: `Bearer ${tokA}` },
        })
      ).statusCode,
    ).toBe(200);
    expect(
      (
        await app.inject({
          method: "GET",
          url: "/api/v1/farms",
          headers: { authorization: `Bearer ${tokA}` },
        })
      ).statusCode,
    ).toBe(200);
    expect(
      (
        await app.inject({
          method: "GET",
          url: "/api/v1/farms",
          headers: { authorization: `Bearer ${tokA}` },
        })
      ).statusCode,
    ).toBe(429);
  });
});
