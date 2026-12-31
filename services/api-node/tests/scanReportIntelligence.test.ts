import { describe, expect, it } from "vitest";
import { buildApp } from "../src/app.js";
import { loadConfig } from "../src/config/env.js";
import { buildSafeFallbackReport } from "../src/services/geminiAdapter.js";
import { createShareToken, verifyShareToken } from "../src/services/shareTokenService.js";

const JWT_SECRET = "test-secret-key-at-least-32-chars-long";

describe("Scan Report Intelligence, Localization & Secure Share Links", () => {
  it("builds safe localized fallback reports in en, hi, and mr without inventing dosages", () => {
    for (const lang of ["en", "hi", "mr"] as const) {
      const report = buildSafeFallbackReport({
        predictedIssue: "Tomato_Early_Blight",
        cropName: "Tomato",
        confidence: 0.78,
        isLowConfidence: false,
        language: lang,
      });
      expect(report.language).toBe(lang);
      expect(report.localized_title.length).toBeGreaterThan(0);
      expect(report.chemical_guidance.applicable).toBe(false);
      expect(report.chemical_guidance.safety_precautions.length).toBeGreaterThan(0);
      expect(report.next_action_plan.immediate.length).toBeGreaterThan(0);
      expect(report.safety_disclaimer.length).toBeGreaterThan(0);
    }
  });

  it("signs, verifies, and rejects tampered or expired share tokens", () => {
    const report = buildSafeFallbackReport({
      predictedIssue: "Early_Blight",
      cropName: "Tomato",
      confidence: 0.85,
      isLowConfidence: false,
      language: "mr",
    });

    const { token } = createShareToken(
      {
        jti: "jti-123",
        scan_date: "2026-12-31T10:00:00Z",
        crop_name: "Tomato",
        confidence: 0.85,
        is_low_confidence: false,
        report,
      },
      JWT_SECRET,
      30,
    );

    const verified = verifyShareToken(token, JWT_SECRET);
    expect(verified).not.toBeNull();
    expect(verified?.report.language).toBe("mr");
    expect((verified as unknown as Record<string, unknown>).owner_id).toBeUndefined();

    // Tampered token fails verification
    const tampered = `${token.slice(0, -4)}AAAA`;
    expect(verifyShareToken(tampered, JWT_SECRET)).toBeNull();

    // Expired token fails verification
    const { token: expired } = createShareToken(
      {
        jti: "jti-exp",
        scan_date: "2026-01-01T00:00:00Z",
        crop_name: "Tomato",
        confidence: 0.8,
        is_low_confidence: false,
        report,
      },
      JWT_SECRET,
      -1,
    );
    expect(verifyShareToken(expired, JWT_SECRET)).toBeNull();
  });

  it("serves valid shared reports publicly and rejects invalid tokens with 404", async () => {
    const app = await buildApp({
      config: loadConfig({ NODE_ENV: "test", SUPABASE_JWT_SECRET: JWT_SECRET }),
    });
    const report = buildSafeFallbackReport({
      predictedIssue: "Leaf_Spot",
      cropName: "Cotton",
      confidence: 0.82,
      isLowConfidence: false,
      language: "hi",
    });
    const { token } = createShareToken(
      {
        jti: "jti-pub",
        scan_date: "2026-12-31T12:00:00Z",
        crop_name: "Cotton",
        confidence: 0.82,
        is_low_confidence: false,
        report,
      },
      JWT_SECRET,
    );

    const ok = await app.inject({
      method: "GET",
      url: `/api/v1/public/shared-reports/${encodeURIComponent(token)}`,
    });
    expect(ok.statusCode).toBe(200);
    expect(ok.json().report.language).toBe("hi");
    expect(ok.json().crop_name).toBe("Cotton");

    const bad = await app.inject({
      method: "GET",
      url: "/api/v1/public/shared-reports/invalid-token",
    });
    expect(bad.statusCode).toBe(404);
  });
});
