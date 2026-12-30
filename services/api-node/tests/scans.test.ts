import { SignJWT } from "jose";
import { describe, expect, it } from "vitest";
import { buildApp } from "../src/app.js";
import { loadConfig } from "../src/config/env.js";
import { CropRecord, CropRepository } from "../src/repositories/cropRepo.js";
import { FarmRecord, FarmRepository } from "../src/repositories/farmRepo.js";
import { PlotRecord, PlotRepository } from "../src/repositories/plotRepo.js";
import { ProfileRecord, ProfileRepository } from "../src/repositories/profileRepo.js";
import {
  AdvisoryContentRecord,
  DiseaseKnowledgeRecord,
  DuplicateClientRecordError,
  ScanCreateInput,
  ScanFeedbackRecord,
  ScanReportRecord,
  ScanRepository,
} from "../src/repositories/scanRepo.js";
import {
  CropCreateInput,
  CropUpdateInput,
  FarmCreateInput,
  FarmUpdateInput,
  PlotCreateInput,
  PlotUpdateInput,
  ProfileUpdateInput,
} from "../src/schemas/api.js";
import { GeminiCropAdapter, GeminiVisionClient } from "../src/services/geminiAdapter.js";
import { StorageService } from "../src/services/storageService.js";
import { NotFoundError } from "../src/utils/errors.js";

const JWT_SECRET = "test-secret-key-at-least-32-chars-long";
const FARMER_A = "11111111-1111-4111-8111-111111111111";
const FARMER_B = "22222222-2222-4222-8222-222222222222";
const VALID_JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46]);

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

function buildMultipartBody(
  fields: Record<string, string>,
  file?: { fieldname: string; filename: string; contentType: string; data: Buffer },
) {
  const boundary = "----CropDoctorTestBoundary789";
  const parts: Buffer[] = [];
  for (const [k, v] of Object.entries(fields)) {
    parts.push(
      Buffer.from(
        `--${boundary}\r\nContent-Disposition: form-data; name="${k}"\r\n\r\n${v}\r\n`,
      ),
    );
  }
  if (file) {
    parts.push(
      Buffer.from(
        `--${boundary}\r\nContent-Disposition: form-data; name="${file.fieldname}"; filename="${file.filename}"\r\nContent-Type: ${file.contentType}\r\n\r\n`,
      ),
    );
    parts.push(file.data);
    parts.push(Buffer.from("\r\n"));
  }
  parts.push(Buffer.from(`--${boundary}--\r\n`));
  return {
    payload: Buffer.concat(parts),
    headers: { "content-type": `multipart/form-data; boundary=${boundary}` },
  };
}

class MemProfileRepo implements ProfileRepository {
  async getById(userId: string): Promise<ProfileRecord | null> {
    const now = new Date().toISOString();
    return {
      id: userId,
      full_name: "Farmer",
      phone: null,
      preferred_language: "en",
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
      village: null,
      district: null,
      state: null,
      approximate_location: null,
      area: null,
      area_unit: "acre",
      created_at: now,
      updated_at: now,
    };
    this.items.set(rec.id, rec);
    return rec;
  }
  async update(id: string, ownerId: string, _t: string, updates: FarmUpdateInput) {
    const f = await this.getByIdAndOwner(id, ownerId);
    if (!f) throw new NotFoundError("Farm");
    return { ...f, ...updates };
  }
  async softDelete(id: string, ownerId: string) {
    const f = await this.getByIdAndOwner(id, ownerId);
    if (!f) throw new NotFoundError("Farm");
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
      area: null,
      area_unit: "acre",
      soil_type: null,
      irrigation_type: null,
      created_at: now,
      updated_at: now,
    };
    this.items.set(rec.id, rec);
    return rec;
  }
  async update(plotId: string, ownerId: string, _t: string, updates: PlotUpdateInput) {
    const p = await this.getByIdAndOwner(plotId, ownerId);
    if (!p) throw new NotFoundError("Plot");
    return { ...p, ...updates };
  }
  async softDelete() {}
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
      variety: null,
      sowing_date: null,
      current_stage: null,
      status: "active",
      created_at: now,
      updated_at: now,
    };
    this.items.set(rec.id, rec);
    return rec;
  }
  async update(cropId: string, ownerId: string, _t: string, updates: CropUpdateInput) {
    const c = await this.getByIdAndOwner(cropId, ownerId);
    if (!c) throw new NotFoundError("Crop");
    return { ...c, ...updates };
  }
  async softDelete() {}
}

class MemScanRepo implements ScanRepository {
  scans = new Map<string, ScanReportRecord>();
  feedbacks: ScanFeedbackRecord[] = [];
  diseases: DiseaseKnowledgeRecord[] = [];
  advisories: AdvisoryContentRecord[] = [];

  async getByClientRecordId(ownerId: string, clientRecordId: string) {
    return (
      [...this.scans.values()].find(
        (s) => s.owner_id === ownerId && s.client_record_id === clientRecordId && !s.deleted_at,
      ) ?? null
    );
  }
  async createScan(_t: string, input: ScanCreateInput) {
    const now = new Date().toISOString();
    const rec: ScanReportRecord = { ...input, created_at: now, updated_at: now };
    this.scans.set(rec.id, rec);
    return rec;
  }
  async listScans(
    ownerId: string,
    _t: string,
    filters: { farm_id?: string; plot_id?: string; crop_id?: string; limit?: number },
  ) {
    return [...this.scans.values()]
      .filter((s) => {
        if (s.owner_id !== ownerId || s.deleted_at) return false;
        if (filters.farm_id && s.farm_id !== filters.farm_id) return false;
        if (filters.plot_id && s.plot_id !== filters.plot_id) return false;
        if (filters.crop_id && s.crop_id !== filters.crop_id) return false;
        return true;
      })
      .slice(0, filters.limit ?? 50);
  }
  async getByIdAndOwner(scanId: string, ownerId: string) {
    const s = this.scans.get(scanId);
    return s && s.owner_id === ownerId && !s.deleted_at ? s : null;
  }
  async createFeedback(
    scanId: string,
    userId: string,
    _t: string,
    feedbackType: string,
    comment: string | null,
  ) {
    const rec: ScanFeedbackRecord = {
      id: crypto.randomUUID(),
      scan_id: scanId,
      user_id: userId,
      feedback_type: feedbackType,
      comment,
      created_at: new Date().toISOString(),
    };
    this.feedbacks.push(rec);
    return rec;
  }
  async findPublishedKnowledge(predictedIssue: string, language: string) {
    const norm = predictedIssue.replace(/_/g, " ").trim().toLowerCase();
    for (const lang of language === "en" ? ["en"] : [language, "en"]) {
      const disease =
        this.diseases.find(
          (d) =>
            d.language === lang &&
            (norm.includes(d.disease_name.toLowerCase()) ||
              `${d.crop_name} ${d.disease_name}`.toLowerCase().includes(norm)),
        ) ?? null;
      if (disease) {
        const advisory =
          this.advisories.find((a) => a.disease_id === disease.id && a.language === lang) ?? null;
        return { disease, advisory };
      }
    }
    return { disease: null, advisory: null };
  }
}

class MemStorageService implements StorageService {
  uploadedPaths: string[] = [];
  signedUrlRequests: string[] = [];
  deletedPaths: string[] = [];
  failDelete = false;
  async uploadPrivateImage(objectPath: string) {
    this.uploadedPaths.push(objectPath);
    return true;
  }
  async createSignedUrl(objectPath: string) {
    this.signedUrlRequests.push(objectPath);
    return `https://signed.example.local/storage/v1/object/sign/crop-scans-private/${objectPath}?token=short-lived`;
  }
  async deletePrivateImage(objectPath: string) {
    if (this.failDelete) throw new Error("storage delete failed");
    this.deletedPaths.push(objectPath);
    return true;
  }
}

async function setupScanTest(geminiHandler: GeminiVisionClient["generateScreeningJson"], maxUploadMb = 5) {
  const cfg = loadConfig({
    NODE_ENV: "test",
    SUPABASE_JWT_SECRET: JWT_SECRET,
    MAX_UPLOAD_SIZE_MB: String(maxUploadMb),
    AI_CONFIDENCE_THRESHOLD: "0.70",
  });
  const scanRepo = new MemScanRepo();
  const storageService = new MemStorageService();
  const geminiAdapter = new GeminiCropAdapter(cfg, { generateScreeningJson: geminiHandler });
  const app = await buildApp({
    config: cfg,
    profileRepo: new MemProfileRepo(),
    farmRepo: new MemFarmRepo(),
    plotRepo: new MemPlotRepo(),
    cropRepo: new MemCropRepo(),
    scanRepo,
    storageService,
    geminiAdapter,
  });
  const tokA = await signJwt(FARMER_A);
  const tokB = await signJwt(FARMER_B);

  const farmRes = await app.inject({
    method: "POST",
    url: "/api/v1/farms",
    headers: { authorization: `Bearer ${tokA}` },
    payload: { name: "Farm A" },
  });
  const farmId = farmRes.json().id as string;
  const plotRes = await app.inject({
    method: "POST",
    url: `/api/v1/farms/${farmId}/plots`,
    headers: { authorization: `Bearer ${tokA}` },
    payload: { name: "Plot 1" },
  });
  const plotId = plotRes.json().id as string;
  const cropRes = await app.inject({
    method: "POST",
    url: `/api/v1/plots/${plotId}/crops`,
    headers: { authorization: `Bearer ${tokA}` },
    payload: { crop_name: "Tomato" },
  });
  const cropId = cropRes.json().id as string;

  return { app, tokA, tokB, farmId, plotId, cropId, scanRepo, storageService };
}

describe("Phase 7.9 Scan API Migration (Mocked Gemini & Storage)", () => {
  it("rejects unauthenticated scan requests with 401 and invalid UUIDs with 422", async () => {
    const { app, tokA } = await setupScanTest(async () => "{}");
    const id = crypto.randomUUID();
    expect((await app.inject({ method: "POST", url: "/api/v1/scans/analyze" })).statusCode).toBe(401);
    expect((await app.inject({ method: "GET", url: "/api/v1/scans" })).statusCode).toBe(401);
    expect((await app.inject({ method: "GET", url: `/api/v1/scans/${id}` })).statusCode).toBe(401);
    expect((await app.inject({ method: "POST", url: `/api/v1/scans/${id}/feedback` })).statusCode).toBe(401);

    const auth = { authorization: `Bearer ${tokA}` };
    expect((await app.inject({ method: "GET", url: "/api/v1/scans/bad-uuid", headers: auth })).statusCode).toBe(422);
    expect((await app.inject({ method: "GET", url: "/api/v1/scans?farm_id=bad-uuid", headers: auth })).statusCode).toBe(422);
    expect((await app.inject({ method: "POST", url: "/api/v1/scans/bad-uuid/feedback", headers: auth, payload: { feedback_type: "helpful" } })).statusCode).toBe(422);
  });

  it("rejects unsupported MIME types (415), oversized uploads (413), and invalid magic bytes (400)", async () => {
    const { app, tokA, farmId } = await setupScanTest(async () => "{}", 1);

    const badMime = buildMultipartBody(
      { farm_id: farmId },
      { fieldname: "image", filename: "leaf.gif", contentType: "image/gif", data: Buffer.from("GIF89a") },
    );
    const rMime = await app.inject({
      method: "POST",
      url: "/api/v1/scans/analyze",
      headers: { authorization: `Bearer ${tokA}`, ...badMime.headers },
      payload: badMime.payload,
    });
    expect(rMime.statusCode).toBe(415);

    const badMagic = buildMultipartBody(
      { farm_id: farmId },
      { fieldname: "image", filename: "fake.jpg", contentType: "image/jpeg", data: Buffer.from("not-a-jpeg") },
    );
    const rMagic = await app.inject({
      method: "POST",
      url: "/api/v1/scans/analyze",
      headers: { authorization: `Bearer ${tokA}`, ...badMagic.headers },
      payload: badMagic.payload,
    });
    expect(rMagic.statusCode).toBe(400);

    const bigBuf = Buffer.concat([VALID_JPEG, Buffer.alloc(1024 * 1024 + 100)]);
    const oversized = buildMultipartBody(
      { farm_id: farmId },
      { fieldname: "image", filename: "big.jpg", contentType: "image/jpeg", data: bigBuf },
    );
    const rBig = await app.inject({
      method: "POST",
      url: "/api/v1/scans/analyze",
      headers: { authorization: `Bearer ${tokA}`, ...oversized.headers },
      payload: oversized.payload,
    });
    expect(rBig.statusCode).toBe(413);
  });

  it("honestly abstains on non-plant, low-quality, and malformed Gemini responses", async () => {
    // Non-plant image
    const nonPlant = await setupScanTest(async () =>
      JSON.stringify({ is_plant_leaf: false, image_quality_ok: true, predicted_issue: "Tomato_Blight", confidence: 0.92 }),
    );
    const req1 = buildMultipartBody(
      { farm_id: nonPlant.farmId },
      { fieldname: "image", filename: "leaf.jpg", contentType: "image/jpeg", data: VALID_JPEG },
    );
    const res1 = await nonPlant.app.inject({
      method: "POST",
      url: "/api/v1/scans/analyze",
      headers: { authorization: `Bearer ${nonPlant.tokA}`, ...req1.headers },
      payload: req1.payload,
    });
    expect(res1.statusCode).toBe(201);
    expect(res1.json().predicted_issue).toBe("unable_to_identify_reliably");
    expect(res1.json().is_low_confidence).toBe(true);
    expect(res1.json().review_status).toBe("pending_review");

    // Low-quality image
    const lowQual = await setupScanTest(async () =>
      JSON.stringify({ is_plant_leaf: true, image_quality_ok: false, predicted_issue: "Tomato_Blight", confidence: 0.95 }),
    );
    const res2 = await lowQual.app.inject({
      method: "POST",
      url: "/api/v1/scans/analyze",
      headers: { authorization: `Bearer ${lowQual.tokA}`, ...req1.headers },
      payload: buildMultipartBody({ farm_id: lowQual.farmId }, { fieldname: "image", filename: "leaf.jpg", contentType: "image/jpeg", data: VALID_JPEG }).payload,
    });
    expect(res2.statusCode).toBe(201);
    expect(res2.json().predicted_issue).toBe("unable_to_identify_reliably");
    expect(res2.json().is_low_confidence).toBe(true);

    // Malformed Gemini response
    const malformed = await setupScanTest(async () => "{not-valid-json");
    const mReq = buildMultipartBody(
      { farm_id: malformed.farmId },
      { fieldname: "image", filename: "leaf.jpg", contentType: "image/jpeg", data: VALID_JPEG },
    );
    const res3 = await malformed.app.inject({
      method: "POST",
      url: "/api/v1/scans/analyze",
      headers: { authorization: `Bearer ${malformed.tokA}`, ...mReq.headers },
      payload: mReq.payload,
    });
    expect(res3.statusCode).toBe(201);
    expect(res3.json().predicted_issue).toBe("unable_to_identify_reliably");
    expect(res3.json().confidence).toBeNull();
    expect(res3.json().is_low_confidence).toBe(true);
  });

  it("returns 503 when Gemini times out or fails", async () => {
    const { app, tokA, farmId } = await setupScanTest(async () => {
      throw new Error("ETIMEDOUT");
    });
    const req = buildMultipartBody(
      { farm_id: farmId },
      { fieldname: "image", filename: "leaf.jpg", contentType: "image/jpeg", data: VALID_JPEG },
    );
    const res = await app.inject({
      method: "POST",
      url: "/api/v1/scans/analyze",
      headers: { authorization: `Bearer ${tokA}`, ...req.headers },
      payload: req.payload,
    });
    expect(res.statusCode).toBe(503);
    expect(res.json().error.code).toBe("GEMINI_UNAVAILABLE");
  });

  it("enforces owner-scoped scan history, signed URLs, feedback, idempotency, and unknown disease handling", async () => {
    const { app, tokA, tokB, farmId, plotId, cropId, storageService } = await setupScanTest(
      async () =>
        JSON.stringify({
          is_plant_leaf: true,
          image_quality_ok: true,
          predicted_issue: "Unlisted_Unknown_Spot",
          confidence: 0.88,
        }),
    );

    const cid = crypto.randomUUID();
    const req = buildMultipartBody(
      {
        farm_id: farmId,
        plot_id: plotId,
        crop_id: cropId,
        client_record_id: cid,
        image_path: "../../etc/passwd", // must be ignored
      },
      { fieldname: "image", filename: "leaf.jpg", contentType: "image/jpeg", data: VALID_JPEG },
    );
    const create1 = await app.inject({
      method: "POST",
      url: "/api/v1/scans/analyze",
      headers: { authorization: `Bearer ${tokA}`, ...req.headers },
      payload: req.payload,
    });
    expect(create1.statusCode).toBe(201);
    const body1 = create1.json();
    expect(body1.image_path.startsWith(`${FARMER_A}/`)).toBe(true);
    expect(body1.image_path).not.toContain("passwd");
    expect(body1.signed_image_url).toContain("token=short-lived");
    expect(body1.advisory).toBeNull(); // unknown disease -> safe null advisory

    // Idempotent retry with same client_record_id returns same scan
    const create2 = await app.inject({
      method: "POST",
      url: "/api/v1/scans/analyze",
      headers: { authorization: `Bearer ${tokA}`, ...req.headers },
      payload: req.payload,
    });
    expect(create2.statusCode).toBe(201);
    expect(create2.json().id).toBe(body1.id);

    // Farmer B cannot read scan, trigger signed URL, or submit feedback
    const signedCountBeforeB = storageService.signedUrlRequests.length;
    expect((await app.inject({ method: "GET", url: `/api/v1/scans/${body1.id}`, headers: { authorization: `Bearer ${tokB}` } })).statusCode).toBe(404);
    expect(storageService.signedUrlRequests.length).toBe(signedCountBeforeB);
    expect((await app.inject({ method: "GET", url: "/api/v1/scans", headers: { authorization: `Bearer ${tokB}` } })).json()).toEqual([]);
    expect(
      (
        await app.inject({
          method: "POST",
          url: `/api/v1/scans/${body1.id}/feedback`,
          headers: { authorization: `Bearer ${tokB}` },
          payload: { feedback_type: "helpful" },
        })
      ).statusCode,
    ).toBe(404);

    // Farmer A can filter history and submit feedback
    const listFiltered = await app.inject({
      method: "GET",
      url: `/api/v1/scans?farm_id=${farmId}&plot_id=${plotId}&crop_id=${cropId}`,
      headers: { authorization: `Bearer ${tokA}` },
    });
    expect(listFiltered.statusCode).toBe(200);
    expect(listFiltered.json()).toHaveLength(1);

    const fb = await app.inject({
      method: "POST",
      url: `/api/v1/scans/${body1.id}/feedback`,
      headers: { authorization: `Bearer ${tokA}` },
      payload: { feedback_type: "helpful", comment: "Clear guidance" },
    });
    expect(fb.statusCode).toBe(201);
    expect(fb.json().scan_id).toBe(body1.id);
    expect(fb.json().user_id).toBe(FARMER_A);
  });

  it("cleans up orphaned storage object on DB failure and handles concurrent duplicate client_record_id", async () => {
    const { app, tokA, farmId, scanRepo, storageService } = await setupScanTest(async () =>
      JSON.stringify({ is_plant_leaf: true, image_quality_ok: true, predicted_issue: "Tomato_Blight", confidence: 0.91 }),
    );
    const req = buildMultipartBody(
      { farm_id: farmId, client_record_id: crypto.randomUUID() },
      { fieldname: "image", filename: "leaf.jpg", contentType: "image/jpeg", data: VALID_JPEG },
    );

    // 1. DB insert failure after upload -> cleans up uploaded object, returns 500 safely
    const origCreate = scanRepo.createScan.bind(scanRepo);
    scanRepo.createScan = async () => {
      throw new Error("DB connection lost");
    };
    const failRes = await app.inject({
      method: "POST",
      url: "/api/v1/scans/analyze",
      headers: { authorization: `Bearer ${tokA}`, ...req.headers },
      payload: req.payload,
    });
    expect(failRes.statusCode).toBe(500);
    expect(storageService.uploadedPaths).toHaveLength(1);
    expect(storageService.deletedPaths).toEqual([storageService.uploadedPaths[0]]);
    expect(failRes.json().error.message).toBe("An unexpected error occurred");

    // 2. Concurrent duplicate race: first succeeds, second hits DuplicateClientRecordError -> cleans up second object and returns first scan
    scanRepo.createScan = origCreate;
    const cidRace = crypto.randomUUID();
    const raceReq = buildMultipartBody(
      { farm_id: farmId, client_record_id: cidRace },
      { fieldname: "image", filename: "leaf.jpg", contentType: "image/jpeg", data: VALID_JPEG },
    );
    const first = await app.inject({
      method: "POST",
      url: "/api/v1/scans/analyze",
      headers: { authorization: `Bearer ${tokA}`, ...raceReq.headers },
      payload: raceReq.payload,
    });
    expect(first.statusCode).toBe(201);
    const firstPath = first.json().image_path as string;

    // Simulate race where getByClientRecordId missed before insert, then insert throws DuplicateClientRecordError
    const origGetCid = scanRepo.getByClientRecordId.bind(scanRepo);
    let firstLookup = true;
    scanRepo.getByClientRecordId = async (ownerId, cid) => {
      if (firstLookup) {
        firstLookup = false;
        return null;
      }
      return origGetCid(ownerId, cid);
    };
    scanRepo.createScan = async () => {
      throw new DuplicateClientRecordError();
    };
    const second = await app.inject({
      method: "POST",
      url: "/api/v1/scans/analyze",
      headers: { authorization: `Bearer ${tokA}`, ...raceReq.headers },
      payload: raceReq.payload,
    });
    expect(second.statusCode).toBe(201);
    expect(second.json().id).toBe(first.json().id);
    // Second upload was cleaned up; first scan's image was never deleted
    expect(storageService.deletedPaths).not.toContain(firstPath);
    expect(storageService.deletedPaths.length).toBe(2);
  });

  it("handles Gemini empty predicted_issue, null JSON, quota errors, and upstream failures without leaking secrets", async () => {
    // Empty predicted_issue + missing abstain_reason
    const emptyIssue = await setupScanTest(async () =>
      JSON.stringify({ is_plant_leaf: true, image_quality_ok: true, predicted_issue: "   ", confidence: 0.95 }),
    );
    const rEmpty = await emptyIssue.app.inject({
      method: "POST",
      url: "/api/v1/scans/analyze",
      headers: {
        authorization: `Bearer ${emptyIssue.tokA}`,
        ...buildMultipartBody({ farm_id: emptyIssue.farmId }, { fieldname: "image", filename: "leaf.jpg", contentType: "image/jpeg", data: VALID_JPEG }).headers,
      },
      payload: buildMultipartBody({ farm_id: emptyIssue.farmId }, { fieldname: "image", filename: "leaf.jpg", contentType: "image/jpeg", data: VALID_JPEG }).payload,
    });
    expect(rEmpty.statusCode).toBe(201);
    expect(rEmpty.json().predicted_issue).toBe("unable_to_identify_reliably");
    expect(rEmpty.json().is_low_confidence).toBe(true);
    expect(rEmpty.json().quality).toBeNull();
    expect(rEmpty.json().top_predictions).toEqual([]);

    // JSON "null"
    const nullJson = await setupScanTest(async () => "null");
    const nReq = buildMultipartBody({ farm_id: nullJson.farmId }, { fieldname: "image", filename: "leaf.jpg", contentType: "image/jpeg", data: VALID_JPEG });
    const rNull = await nullJson.app.inject({
      method: "POST",
      url: "/api/v1/scans/analyze",
      headers: { authorization: `Bearer ${nullJson.tokA}`, ...nReq.headers },
      payload: nReq.payload,
    });
    expect(rNull.statusCode).toBe(201);
    expect(rNull.json().predicted_issue).toBe("unable_to_identify_reliably");

    // Quota / rate-limit failure (429) -> 503 with zero secret/provider leak and zero storage upload
    const quotaFail = await setupScanTest(async () => {
      throw new Error("429 Resource Exhausted for key AIzaSyFAKE_SECRET_KEY");
    });
    const qReq = buildMultipartBody({ farm_id: quotaFail.farmId }, { fieldname: "image", filename: "leaf.jpg", contentType: "image/jpeg", data: VALID_JPEG });
    const rQuota = await quotaFail.app.inject({
      method: "POST",
      url: "/api/v1/scans/analyze",
      headers: { authorization: `Bearer ${quotaFail.tokA}`, ...qReq.headers },
      payload: qReq.payload,
    });
    expect(rQuota.statusCode).toBe(503);
    expect(JSON.stringify(rQuota.json())).not.toContain("AIzaSy");
    expect(JSON.stringify(rQuota.json())).not.toContain("Resource Exhausted");
    expect(quotaFail.storageService.uploadedPaths).toHaveLength(0);
  });
});
