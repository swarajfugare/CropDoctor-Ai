import { GoogleGenAI, Type } from "@google/genai";
import { NodeApiConfig } from "../config/env.js";
import { ServiceUnavailableError, ValidationError } from "../utils/errors.js";

export interface GeminiScreeningResult {
  is_plant_leaf: boolean;
  image_quality_ok: boolean;
  predicted_issue: string;
  confidence: number | null;
  is_low_confidence: boolean;
  model_version: string;
  limitations: string;
  abstain_reason: string | null;
}

export interface GeminiDiagnosticResult {
  configured: boolean;
  model: string;
  timeout_ms: number;
  reachable: boolean;
  status_code: number | null;
  error_code: string | null;
  latency_ms: number | null;
}

export function classifyGeminiError(err: unknown): {
  code: string;
  message: string;
  statusCode: number | null;
} {
  const errObj = err as { status?: number; statusCode?: number; name?: string; message?: string; code?: string };
  const rawMsg = errObj?.message ?? String(err);
  const parsedStatusMatch = rawMsg.match(/got status:\s*(\d{3})/i) ?? rawMsg.match(/"code"\s*:\s*(\d{3})/);
  const status =
    typeof errObj?.status === "number"
      ? errObj.status
      : typeof errObj?.statusCode === "number"
        ? errObj.statusCode
        : parsedStatusMatch
          ? Number(parsedStatusMatch[1])
          : null;
  const name = (errObj?.name ?? "").toLowerCase();
  const msg = rawMsg.toLowerCase();

  if (name === "aborterror" || msg.includes("abort") || msg.includes("timeout") || errObj?.code === "ETIMEDOUT") {
    return {
      code: "GEMINI_TIMEOUT",
      message: "AI screening request timed out. Please try again.",
      statusCode: 504,
    };
  }
  if (status === 429 || msg.includes("resource_exhausted") || msg.includes("quota") || msg.includes("rate limit")) {
    return {
      code: "GEMINI_RATE_LIMITED",
      message: "AI screening quota is temporarily reached. Please try again shortly.",
      statusCode: 429,
    };
  }
  if (status === 401 || status === 403 || msg.includes("api_key_invalid") || msg.includes("permission_denied") || msg.includes("api key")) {
    return {
      code: "GEMINI_AUTH_ERROR",
      message: "AI screening service credentials are invalid or restricted.",
      statusCode: status,
    };
  }
  if (status === 404 || msg.includes("not found") || msg.includes("is not supported")) {
    return {
      code: "GEMINI_MODEL_UNAVAILABLE",
      message: "Configured AI screening model is unavailable.",
      statusCode: status,
    };
  }
  if (status === 400 || msg.includes("invalid_argument")) {
    return {
      code: "GEMINI_BAD_REQUEST",
      message: "AI screening could not process this image format or request.",
      statusCode: 400,
    };
  }
  if (msg.includes("fetch failed") || msg.includes("enotfound") || msg.includes("econnrefused") || msg.includes("network")) {
    return {
      code: "GEMINI_NETWORK_ERROR",
      message: "AI screening service is unreachable from the API server.",
      statusCode: null,
    };
  }
  return {
    code: "GEMINI_UNAVAILABLE",
    message: "AI screening service is temporarily unavailable.",
    statusCode: status,
  };
}

export interface GeminiVisionClient {
  generateScreeningJson(params: {
    model: string;
    imageBytes: Buffer;
    mimeType: string;
    prompt: string;
    timeoutMs: number;
  }): Promise<string>;
  probeHealth?(params: { model: string; timeoutMs: number }): Promise<void>;
}

const ALLOWED_MIME_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

const SCREENING_LIMITATIONS =
  "Gemini Vision output is an experimental screening indicator, NOT a calibrated disease probability or confirmed agricultural diagnosis.";

export class DefaultGeminiVisionClient implements GeminiVisionClient {
  private readonly ai: GoogleGenAI;

  constructor(apiKey: string) {
    this.ai = new GoogleGenAI({ apiKey });
  }

  async generateScreeningJson(params: {
    model: string;
    imageBytes: Buffer;
    mimeType: string;
    prompt: string;
    timeoutMs: number;
  }): Promise<string> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), params.timeoutMs);
    try {
      const response = await this.ai.models.generateContent({
        model: params.model,
        contents: [
          {
            inlineData: {
              mimeType: params.mimeType,
              data: params.imageBytes.toString("base64"),
            },
          },
          params.prompt,
        ],
        config: {
          abortSignal: controller.signal,
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              is_plant_leaf: { type: Type.BOOLEAN },
              image_quality_ok: { type: Type.BOOLEAN },
              predicted_issue: { type: Type.STRING },
              confidence: { type: Type.NUMBER },
              abstain_reason: { type: Type.STRING, nullable: true },
            },
            required: ["is_plant_leaf", "image_quality_ok", "predicted_issue", "confidence"],
          },
        },
      });
      return response.text ?? "";
    } finally {
      clearTimeout(timer);
    }
  }

  async probeHealth(params: { model: string; timeoutMs: number }): Promise<void> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), Math.min(params.timeoutMs, 8000));
    try {
      await this.ai.models.generateContent({
        model: params.model,
        contents: "Reply with OK.",
        config: { abortSignal: controller.signal },
      });
    } finally {
      clearTimeout(timer);
    }
  }
}

/**
 * Server-side Gemini Vision adapter foundation.
 * Reads GEMINI_API_KEY exclusively on the server and enforces honest abstention.
 */
export class GeminiCropAdapter {
  private readonly client: GeminiVisionClient | null;

  constructor(
    private readonly cfg: NodeApiConfig,
    injectedClient?: GeminiVisionClient,
  ) {
    this.client =
      injectedClient ?? (cfg.geminiApiKey ? new DefaultGeminiVisionClient(cfg.geminiApiKey) : null);
  }

  get isConfigured(): boolean {
    return this.client !== null;
  }

  async diagnose(): Promise<GeminiDiagnosticResult> {
    if (!this.client) {
      return {
        configured: false,
        model: this.cfg.geminiModel,
        timeout_ms: this.cfg.geminiTimeoutMs,
        reachable: false,
        status_code: null,
        error_code: "GEMINI_NOT_CONFIGURED",
        latency_ms: null,
      };
    }
    const start = Date.now();
    if (!this.client.probeHealth) {
      return {
        configured: true,
        model: this.cfg.geminiModel,
        timeout_ms: this.cfg.geminiTimeoutMs,
        reachable: true,
        status_code: 200,
        error_code: null,
        latency_ms: Date.now() - start,
      };
    }
    try {
      await this.client.probeHealth({
        model: this.cfg.geminiModel,
        timeoutMs: this.cfg.geminiTimeoutMs,
      });
      return {
        configured: true,
        model: this.cfg.geminiModel,
        timeout_ms: this.cfg.geminiTimeoutMs,
        reachable: true,
        status_code: 200,
        error_code: null,
        latency_ms: Date.now() - start,
      };
    } catch (err) {
      const classified = classifyGeminiError(err);
      return {
        configured: true,
        model: this.cfg.geminiModel,
        timeout_ms: this.cfg.geminiTimeoutMs,
        reachable: false,
        status_code: classified.statusCode,
        error_code: classified.code,
        latency_ms: Date.now() - start,
      };
    }
  }

  async analyzeLeafImage(params: {
    imageBytes: Buffer;
    mimeType: string;
    cropHint?: string | null;
  }): Promise<GeminiScreeningResult> {
    if (!this.client) {
      throw new ServiceUnavailableError(
        "GEMINI_NOT_CONFIGURED",
        "Gemini AI service is not configured.",
      );
    }
    if (!ALLOWED_MIME_TYPES.has(params.mimeType.toLowerCase())) {
      throw new ValidationError("Unsupported image format. Allowed: JPEG, PNG, WebP.");
    }
    if (params.imageBytes.length === 0 || params.imageBytes.length > this.cfg.maxUploadSizeBytes) {
      throw new ValidationError("Image size is empty or exceeds the maximum upload limit.");
    }

    const prompt = [
      "You are an agricultural crop-leaf screening assistant.",
      "Inspect the image honestly. If the image is blurry, too dark, overexposed, or does NOT clearly show a plant leaf, set image_quality_ok=false or is_plant_leaf=false.",
      "Never invent pesticide dosages or claim a confirmed diagnosis.",
      params.cropHint ? `Farmer crop hint: ${params.cropHint}` : "",
    ]
      .filter(Boolean)
      .join(" ");

    const startedAt = Date.now();
    let rawJson: string;
    try {
      rawJson = await this.client.generateScreeningJson({
        model: this.cfg.geminiModel,
        imageBytes: params.imageBytes,
        mimeType: params.mimeType,
        prompt,
        timeoutMs: this.cfg.geminiTimeoutMs,
      });
    } catch (err) {
      const classified = classifyGeminiError(err);
      const detail = err instanceof Error ? `${err.name}: ${err.message}` : String(err);
      console.error(
        JSON.stringify({
          event: "gemini_screening_failed",
          model: this.cfg.geminiModel,
          error_code: classified.code,
          provider_status: classified.statusCode,
          duration_ms: Date.now() - startedAt,
          detail: detail.slice(0, 300),
        }),
      );
      throw new ServiceUnavailableError(classified.code, classified.message);
    }

    let parsed: {
      is_plant_leaf?: boolean;
      image_quality_ok?: boolean;
      predicted_issue?: string;
      confidence?: number;
      abstain_reason?: string | null;
    };
    try {
      parsed = JSON.parse(rawJson);
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
        throw new Error("Non-object screening JSON");
      }
    } catch {
      return {
        is_plant_leaf: false,
        image_quality_ok: false,
        predicted_issue: "unable_to_identify_reliably",
        confidence: null,
        is_low_confidence: true,
        model_version: `gemini:${this.cfg.geminiModel}`,
        limitations: SCREENING_LIMITATIONS,
        abstain_reason: "Unparseable screening response",
      };
    }

    const conf =
      typeof parsed.confidence === "number" && Number.isFinite(parsed.confidence)
        ? Math.min(1, Math.max(0, parsed.confidence))
        : 0;
    const isLeaf = parsed.is_plant_leaf === true;
    const qualityOk = parsed.image_quality_ok === true;
    const rawIssue = typeof parsed.predicted_issue === "string" ? parsed.predicted_issue.trim() : "";
    const hasIssue = rawIssue.length > 0 && rawIssue !== "unable_to_identify_reliably";
    const lowConf = !isLeaf || !qualityOk || !hasIssue || conf < this.cfg.aiConfidenceThreshold;

    return {
      is_plant_leaf: isLeaf,
      image_quality_ok: qualityOk,
      predicted_issue: lowConf ? "unable_to_identify_reliably" : rawIssue,
      confidence: conf,
      is_low_confidence: lowConf,
      model_version: `gemini:${this.cfg.geminiModel}`,
      limitations: SCREENING_LIMITATIONS,
      abstain_reason: lowConf
        ? (parsed.abstain_reason ?? "Insufficient visual certainty or image quality")
        : null,
    };
  }
}
