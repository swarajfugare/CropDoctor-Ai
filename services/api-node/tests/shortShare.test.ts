import { describe, expect, it } from "vitest";
import { buildApp } from "../src/app.js";
import { loadConfig } from "../src/config/env.js";
import { CropRecord, CropRepository } from "../src/repositories/cropRepo.js";
import { ScanReportRecord, ScanRepository } from "../src/repositories/scanRepo.js";
import { buildSafeFallbackReport } from "../src/services/geminiAdapter.js";
import {
  createShareToken,
  generateShortShareCode,
  hashShortShareCode,
  isShortShareCode,
} from "../src/services/shareTokenService.js";
import { UnauthorizedError } from "../src/utils/errors.js";

const JWT_SECRET = "test-secret-key-at-least-32-chars-long";
const FARMER_A = "11111111-1111-4111-8111-111111111111";
const SCAN_ID = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const CROP_ID = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";

describe("Short & Secure Report Sharing", () => {
  it("generates high-entropy URL-safe short codes and hashes them securely", () => {
    const codes = new Set<string>();
    for (let i = 0; i < 50; i++) {
      const code = generateShortShareCode();
      expect(code.length).toBe(12);
      expect(isShortShareCode(code)).toBe(true);
      expect(hashShortShareCode(code, JWT_SECRET)).not.toBe(code);
      codes.add(code);
    }
    expect(codes.size).toBe(50);
    expect(isShortShareCode("v1.abc.def")).toBe(false);
  });

  it("creates short /r/:code links, serves sanitized public reports, revokes links, and preserves legacy v1 tokens", async () => {
    const scanStore = new Map<string, ScanReportRecord>();
    scanStore.set(SCAN_ID, {
      id: SCAN_ID,
      owner_id: FARMER_A,
      farm_id: "cccccccc-cccc-4ccc-8ccc-cccccccccccc",
      plot_id: null,
      crop_id: CROP_ID,
      disease_id: null,
      client_record_id: null,
      image_path: `${FARMER_A}/leaf.jpg`,
      predicted_issue: "Tomato_Early_Blight",
      confidence: 0.87,
      model_version: "gemini-3.5-flash-lite",
      is_low_confidence: false,
      review_status: "pending",
      farmer_notes: "Leaf spots",
      inference_meta: {},
      created_at: "2026-12-31T10:00:00Z",
    });

    const mockScanRepo = {
      getByClientRecordId: async () => null,
      createScan: async () => {
        throw new Error("unused");
      },
      listScans: async () => [],
      getByIdAndOwner: async (id: string, ownerId: string) => {
        const rec = scanStore.get(id);
        return rec && rec.owner_id === ownerId ? rec : null;
      },
      createFeedback: async () => {
        throw new Error("unused");
      },
      updateInferenceMeta: async (
        scanId: string,
        ownerId: string,
        _token: string,
        meta: Record<string, unknown>,
      ) => {
        const rec = scanStore.get(scanId);
        if (!rec || rec.owner_id !== ownerId) return null;
        const updated = { ...rec, inference_meta: meta };
        scanStore.set(scanId, updated);
        return updated;
      },
      findPublishedKnowledge: async () => ({ disease: null, advisory: null }),
    } as unknown as ScanRepository;

    const mockCropRepo = {
      getByIdAndOwner: async () =>
        ({
          id: CROP_ID,
          owner_id: FARMER_A,
          crop_name: "Tomato",
        }) as unknown as CropRecord,
    } as unknown as CropRepository;

    const app = await buildApp({
      config: loadConfig({
        NODE_ENV: "test",
        SUPABASE_URL: "https://example.supabase.co",
        SUPABASE_ANON_KEY: "anon",
        SUPABASE_JWT_SECRET: JWT_SECRET,
      }),
      jwtVerifier: async (rawToken: string) => {
        if (rawToken !== "valid-farmer-token") {
          throw new UnauthorizedError("Invalid token");
        }
        return {
          userId: FARMER_A,
          email: "farmer@example.com",
          role: "authenticated",
          accessToken: rawToken,
        };
      },
      scanRepo: mockScanRepo,
      cropRepo: mockCropRepo,
    });

    // Unauthorized share creation must return 401
    const unauthRes = await app.inject({
      method: "POST",
      url: `/api/v1/scans/${SCAN_ID}/share`,
      payload: { language: "mr" },
    });
    expect(unauthRes.statusCode).toBe(401);

    // Authorized share creation returns short /r/<code> URL
    const token = "valid-farmer-token";
    const shareRes = await app.inject({
      method: "POST",
      url: `/api/v1/scans/${SCAN_ID}/share`,
      headers: { authorization: `Bearer ${token}` },
      payload: { language: "mr" },
    });
    expect(shareRes.statusCode).toBe(200);
    const shareBody = shareRes.json() as {
      share_url: string;
      short_code: string;
      expires_at: string;
    };
    expect(shareBody.share_url).toBe(`https://farmer.refixer.in/r/${shareBody.short_code}`);
    expect(shareBody.share_url.length).toBeLessThan(48);

    // Public GET resolves the short code without exposing PII or internal metadata
    const publicRes = await app.inject({
      method: "GET",
      url: `/api/v1/public/shared-reports/${shareBody.short_code}`,
    });
    expect(publicRes.statusCode).toBe(200);
    const publicBody = publicRes.json() as Record<string, unknown>;
    expect(publicBody.crop_name).toBe("Tomato");
    expect((publicBody.report as { language: string }).language).toBe("mr");
    expect(publicBody.owner_id).toBeUndefined();
    expect(publicBody.scan_id).toBeUndefined();
    expect(publicBody.model_version).toBeUndefined();

    // Revoking share link immediately invalidates the short code
    const revokeRes = await app.inject({
      method: "DELETE",
      url: `/api/v1/scans/${SCAN_ID}/share`,
      headers: { authorization: `Bearer ${token}` },
    });
    expect(revokeRes.statusCode).toBe(200);

    const afterRevokeRes = await app.inject({
      method: "GET",
      url: `/api/v1/public/shared-reports/${shareBody.short_code}`,
    });
    expect(afterRevokeRes.statusCode).toBe(404);

    // Legacy v1.<compressed>.<sig> tokens remain backward-compatible
    const legacyReport = buildSafeFallbackReport({
      predictedIssue: "Early_Blight",
      cropName: "Tomato",
      confidence: 0.85,
      isLowConfidence: false,
      language: "hi",
    });
    const { token: legacyToken } = createShareToken(
      {
        jti: "legacy-jti-1",
        scan_date: "2026-12-31T10:00:00Z",
        crop_name: "Tomato",
        confidence: 0.85,
        is_low_confidence: false,
        report: legacyReport,
      },
      JWT_SECRET,
      30,
    );
    const legacyRes = await app.inject({
      method: "GET",
      url: `/api/v1/public/shared-reports/${legacyToken}`,
    });
    expect(legacyRes.statusCode).toBe(200);
    expect((legacyRes.json().report as { language: string }).language).toBe("hi");

    await app.close();
  });
});
