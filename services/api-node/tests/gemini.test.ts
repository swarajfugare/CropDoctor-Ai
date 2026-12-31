import { describe, expect, it } from "vitest";
import { loadConfig } from "../src/config/env.js";
import { GeminiCropAdapter, GeminiVisionClient } from "../src/services/geminiAdapter.js";

function makeCfg(apiKey = "fake-server-gemini-key") {
  return loadConfig({
    NODE_ENV: "test",
    GEMINI_API_KEY: apiKey,
    GEMINI_MODEL: "gemini-2.5-flash",
    AI_CONFIDENCE_THRESHOLD: "0.70",
    MAX_UPLOAD_SIZE_MB: "1",
  });
}

describe("GeminiCropAdapter Foundation", () => {
  it("reports unconfigured cleanly when GEMINI_API_KEY is missing", async () => {
    const adapter = new GeminiCropAdapter(makeCfg(""));
    expect(adapter.isConfigured).toBe(false);
    await expect(
      adapter.analyzeLeafImage({
        imageBytes: Buffer.from("fake-jpg"),
        mimeType: "image/jpeg",
      }),
    ).rejects.toThrow("Gemini AI service is not configured.");
  });

  it("abstains honestly when confidence is below threshold or non-leaf", async () => {
    const mockClient: GeminiVisionClient = {
      async generateScreeningJson() {
        return JSON.stringify({
          is_plant_leaf: true,
          image_quality_ok: true,
          predicted_issue: "tomato_early_blight",
          confidence: 0.45,
          abstain_reason: "Blurry leaf veins",
        });
      },
    };
    const adapter = new GeminiCropAdapter(makeCfg(), mockClient);
    const res = await adapter.analyzeLeafImage({
      imageBytes: Buffer.from("valid-bytes"),
      mimeType: "image/jpeg",
    });
    expect(res.is_low_confidence).toBe(true);
    expect(res.predicted_issue).toBe("unable_to_identify_reliably");
    expect(res.limitations).toContain("NOT a calibrated disease probability");
  });

  it("returns structured screening result when confident and acceptable quality", async () => {
    const mockClient: GeminiVisionClient = {
      async generateScreeningJson() {
        return JSON.stringify({
          is_plant_leaf: true,
          image_quality_ok: true,
          predicted_issue: "tomato_early_blight",
          confidence: 0.86,
          abstain_reason: null,
        });
      },
    };
    const adapter = new GeminiCropAdapter(makeCfg(), mockClient);
    const res = await adapter.analyzeLeafImage({
      imageBytes: Buffer.from("valid-bytes"),
      mimeType: "image/png",
      cropHint: "Tomato",
    });
    expect(res.is_low_confidence).toBe(false);
    expect(res.predicted_issue).toBe("tomato_early_blight");
    expect(res.model_version).toBe("gemini:gemini-2.5-flash");
  });

  it("rejects unsupported mime types and oversized uploads", async () => {
    const mockClient: GeminiVisionClient = {
      async generateScreeningJson() {
        return "{}";
      },
    };
    const adapter = new GeminiCropAdapter(makeCfg(), mockClient);
    await expect(
      adapter.analyzeLeafImage({
        imageBytes: Buffer.from("abc"),
        mimeType: "application/pdf",
      }),
    ).rejects.toThrow("Unsupported image format");

    await expect(
      adapter.analyzeLeafImage({
        imageBytes: Buffer.alloc(1024 * 1024 + 10),
        mimeType: "image/jpeg",
      }),
    ).rejects.toThrow("maximum upload limit");
  });

  it("classifies Gemini quota, auth, model, and timeout errors accurately", async () => {
    const cases: Array<{ err: unknown; expectedMsg: string; expectedCode: string }> = [
      { err: Object.assign(new Error("Quota exceeded"), { status: 429 }), expectedMsg: "quota", expectedCode: "GEMINI_RATE_LIMITED" },
      { err: Object.assign(new Error("API_KEY_INVALID"), { status: 403 }), expectedMsg: "credentials", expectedCode: "GEMINI_AUTH_ERROR" },
      { err: Object.assign(new Error("Model not found"), { status: 404 }), expectedMsg: "model", expectedCode: "GEMINI_MODEL_UNAVAILABLE" },
      { err: Object.assign(new Error("Aborted"), { name: "AbortError" }), expectedMsg: "timed out", expectedCode: "GEMINI_TIMEOUT" },
    ];
    for (const c of cases) {
      const adapter = new GeminiCropAdapter(makeCfg(), {
        async generateScreeningJson() {
          throw c.err;
        },
        async probeHealth() {
          throw c.err;
        },
      });
      await expect(
        adapter.analyzeLeafImage({ imageBytes: Buffer.from("valid"), mimeType: "image/jpeg" }),
      ).rejects.toThrow(c.expectedMsg);
      const diag = await adapter.diagnose();
      expect(diag.reachable).toBe(false);
      expect(diag.error_code).toBe(c.expectedCode);
    }
  });
});
