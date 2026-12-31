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

export interface DetailedReportContent {
  language: "en" | "hi" | "mr";
  localized_title: string;
  scientific_name: string | null;
  category: string;
  severity_level: "low" | "moderate" | "high" | "critical" | "unknown";
  severity_reason: string;
  affected_part: string;
  summary: string;
  confidence_explanation: string;
  requires_expert_confirmation: boolean;
  problem_overview: string;
  symptoms: string[];
  early_signs: string[];
  progression_signs: string[];
  possible_causes: string[];
  crop_impact: string[];
  immediate_actions: string[];
  organic_treatments: string[];
  chemical_guidance: {
    applicable: boolean;
    note: string;
    active_ingredient: string | null;
    purpose: string | null;
    application_method: string | null;
    safety_precautions: string[];
    expert_consultation_advice: string;
  };
  next_action_plan: {
    immediate: string[];
    next_3_days: string[];
    next_7_days: string[];
    follow_up: string;
  };
  safety_disclaimer: string;
}

export interface ScanChatMessage {
  id: string;
  role: "user" | "assistant";
  message: string;
  language: "en" | "hi" | "mr";
  created_at: string;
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
  generateTextJson?(params: {
    model: string;
    prompt: string;
    timeoutMs: number;
  }): Promise<string>;
  generateChatText?(params: {
    model: string;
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

  async generateTextJson(params: {
    model: string;
    prompt: string;
    timeoutMs: number;
  }): Promise<string> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), params.timeoutMs);
    try {
      const response = await this.ai.models.generateContent({
        model: params.model,
        contents: params.prompt,
        config: {
          abortSignal: controller.signal,
          responseMimeType: "application/json",
        },
      });
      return response.text ?? "";
    } finally {
      clearTimeout(timer);
    }
  }

  async generateChatText(params: {
    model: string;
    prompt: string;
    timeoutMs: number;
  }): Promise<string> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), params.timeoutMs);
    try {
      const response = await this.ai.models.generateContent({
        model: params.model,
        contents: params.prompt,
        config: { abortSignal: controller.signal },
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

  async generateDetailedReport(params: {
    predictedIssue: string;
    cropName: string | null;
    confidence: number | null;
    isLowConfidence: boolean;
    language: "en" | "hi" | "mr";
    knowledgeSymptoms?: string | null;
    knowledgePrevention?: string | null;
    knowledgeAdvisory?: string | null;
    knowledgeSafetyNote?: string | null;
  }): Promise<DetailedReportContent> {
    const fallback = buildSafeFallbackReport(params);
    if (!this.client?.generateTextJson) {
      return fallback;
    }

    const langName = params.language === "mr" ? "Marathi" : params.language === "hi" ? "Hindi" : "English";
    const prompt = [
      `You are CropDoctor AI, an agricultural extension assistant helping Indian farmers.`,
      `Write EVERY text field in ${langName} (${params.language}). Keep scientific names in Latin where helpful.`,
      `Scan context: crop=${params.cropName ?? "Unknown"}, predicted_issue=${params.predictedIssue}, confidence=${params.confidence ?? "unknown"}, is_low_confidence=${params.isLowConfidence}.`,
      params.knowledgeSymptoms ? `Verified symptoms: ${params.knowledgeSymptoms}.` : "",
      params.knowledgePrevention ? `Verified prevention: ${params.knowledgePrevention}.` : "",
      params.knowledgeAdvisory ? `Verified advisory: ${params.knowledgeAdvisory}.` : "",
      `SAFETY RULES: Never invent pesticide brand names, chemical dosages, dilution ratios, or spray intervals. If is_low_confidence is true or treatment is uncertain, set chemical_guidance.applicable=false and advise consulting KVK / local agricultural officer. Never confuse AI confidence with disease severity.`,
      `Return valid JSON matching keys: localized_title, scientific_name, category, severity_level (low|moderate|high|critical|unknown), severity_reason, affected_part, summary, confidence_explanation, requires_expert_confirmation (boolean), problem_overview, symptoms (string[]), early_signs (string[]), progression_signs (string[]), possible_causes (string[]), crop_impact (string[]), immediate_actions (string[]), organic_treatments (string[]), chemical_guidance { applicable, note, active_ingredient, purpose, application_method, safety_precautions, expert_consultation_advice }, next_action_plan { immediate (string[]), next_3_days (string[]), next_7_days (string[]), follow_up }, safety_disclaimer.`,
    ]
      .filter(Boolean)
      .join(" ");

    try {
      const raw = await this.client.generateTextJson({
        model: this.cfg.geminiModel,
        prompt,
        timeoutMs: this.cfg.geminiTimeoutMs,
      });
      const parsed = JSON.parse(raw) as Partial<DetailedReportContent>;
      if (!parsed || typeof parsed !== "object" || !parsed.localized_title || !parsed.summary) {
        return fallback;
      }
      return {
        ...fallback,
        ...parsed,
        language: params.language,
        symptoms: Array.isArray(parsed.symptoms) && parsed.symptoms.length ? parsed.symptoms : fallback.symptoms,
        early_signs: Array.isArray(parsed.early_signs) ? parsed.early_signs : fallback.early_signs,
        progression_signs: Array.isArray(parsed.progression_signs) ? parsed.progression_signs : fallback.progression_signs,
        possible_causes: Array.isArray(parsed.possible_causes) && parsed.possible_causes.length ? parsed.possible_causes : fallback.possible_causes,
        crop_impact: Array.isArray(parsed.crop_impact) ? parsed.crop_impact : fallback.crop_impact,
        immediate_actions: Array.isArray(parsed.immediate_actions) && parsed.immediate_actions.length ? parsed.immediate_actions : fallback.immediate_actions,
        organic_treatments: Array.isArray(parsed.organic_treatments) ? parsed.organic_treatments : fallback.organic_treatments,
        chemical_guidance: parsed.chemical_guidance
          ? {
              ...fallback.chemical_guidance,
              ...parsed.chemical_guidance,
              safety_precautions: Array.isArray(parsed.chemical_guidance.safety_precautions) && parsed.chemical_guidance.safety_precautions.length
                ? parsed.chemical_guidance.safety_precautions
                : fallback.chemical_guidance.safety_precautions,
            }
          : fallback.chemical_guidance,
        next_action_plan: parsed.next_action_plan
          ? {
              ...fallback.next_action_plan,
              ...parsed.next_action_plan,
              immediate: Array.isArray(parsed.next_action_plan.immediate) ? parsed.next_action_plan.immediate : fallback.next_action_plan.immediate,
              next_3_days: Array.isArray(parsed.next_action_plan.next_3_days) ? parsed.next_action_plan.next_3_days : fallback.next_action_plan.next_3_days,
              next_7_days: Array.isArray(parsed.next_action_plan.next_7_days) ? parsed.next_action_plan.next_7_days : fallback.next_action_plan.next_7_days,
            }
          : fallback.next_action_plan,
      };
    } catch {
      return fallback;
    }
  }

  async answerReportQuestion(params: {
    question: string;
    language: "en" | "hi" | "mr";
    predictedIssue: string;
    cropName: string | null;
    confidence: number | null;
    isLowConfidence: boolean;
    reportSummary: string;
    chatHistory: ScanChatMessage[];
  }): Promise<string> {
    const langName = params.language === "mr" ? "Marathi" : params.language === "hi" ? "Hindi" : "English";
    const fallbackReply =
      params.language === "mr"
        ? "कृपया जवळच्या कृषी विज्ञान केंद्र (KVK) किंवा कृषी अधिकाऱ्यांचा सल्ला घ्या. सध्या AI चॅट तात्पुरती उपलब्ध नाही."
        : params.language === "hi"
          ? "कृपया नजदीकी कृषि विज्ञान केंद्र (KVK) या कृषि अधिकारी से सलाह लें। AI चैट अस्थायी रूप से उपलब्ध नहीं है।"
          : "AI chat is temporarily unavailable. Please consult your local KVK or agricultural officer for guidance.";

    if (!this.client?.generateChatText) {
      return fallbackReply;
    }

    const historyText = params.chatHistory
      .slice(-8)
      .map((m) => `${m.role === "user" ? "Farmer" : "Assistant"}: ${m.message}`)
      .join("\n");

    const prompt = [
      `You are CropDoctor AI, a helpful agricultural assistant for Indian farmers.`,
      `Reply strictly in ${langName} (${params.language}) using simple, clear farmer-friendly language.`,
      `Report context: Crop=${params.cropName ?? "Unknown"}, Issue=${params.predictedIssue}, Confidence=${params.confidence ?? "unknown"}, LowConfidence=${params.isLowConfidence}, Summary=${params.reportSummary}.`,
      `RULES: Do not blindly assume the AI screening is confirmed. If low confidence, explain uncertainty. Never invent pesticide dosages, brand names, or mixing instructions. Recommend consulting KVK / local agricultural officer when uncertain. Ask about crop stage/variety if needed.`,
      historyText ? `Recent conversation:\n${historyText}` : "",
      `Farmer question: ${params.question}`,
    ]
      .filter(Boolean)
      .join("\n\n");

    try {
      const reply = await this.client.generateChatText({
        model: this.cfg.geminiModel,
        prompt,
        timeoutMs: this.cfg.geminiTimeoutMs,
      });
      return reply.trim() || fallbackReply;
    } catch {
      return fallbackReply;
    }
  }
}

export function buildSafeFallbackReport(params: {
  predictedIssue: string;
  cropName: string | null;
  confidence: number | null;
  isLowConfidence: boolean;
  language: "en" | "hi" | "mr";
  knowledgeSymptoms?: string | null;
  knowledgePrevention?: string | null;
  knowledgeAdvisory?: string | null;
  knowledgeSafetyNote?: string | null;
}): DetailedReportContent {
  const issueLabel = params.predictedIssue.replace(/_/g, " ");
  const isHealthy = issueLabel.toLowerCase().includes("healthy");
  const isUncertain = params.isLowConfidence || issueLabel.toLowerCase().includes("unable to identify");

  if (params.language === "mr") {
    return {
      language: "mr",
      localized_title: isUncertain ? "प्राथमिक तपासणी — तज्ञ सल्ला आवश्यक" : issueLabel,
      scientific_name: null,
      category: isHealthy ? "निरोगी" : isUncertain ? "अनिश्चित" : "पीक रोग तपासणी",
      severity_level: isUncertain ? "unknown" : isHealthy ? "low" : "moderate",
      severity_reason: isUncertain
        ? "प्रतिमेची स्पष्टता किंवा AI विश्वास कमी असल्यामुळे तीव्रता निश्चित करता आली नाही."
        : isHealthy
          ? "पानावर रोगाची स्पष्ट लक्षणे आढळली नाहीत."
          : "प्राथमिक AI तपासणीत लक्षणे दिसून आली आहेत; शेतातील प्रत्यक्ष पाहणी आवश्यक आहे.",
      affected_part: "पान",
      summary:
        params.knowledgeAdvisory ??
        (isUncertain
          ? "या फोटोवरून खात्रीशीर निदान होऊ शकले नाही. स्वच्छ नैसर्गिक प्रकाशात पानाचा जवळचा फोटो पुन्हा काढा."
          : `पानावर ${issueLabel} ची संभाव्य लक्षणे आढळली आहेत. ही केवळ प्राथमिक AI तपासणी आहे.`),
      confidence_explanation: isUncertain
        ? "AI विश्वास कमी आहे; कृपया स्पष्ट फोटो घ्या किंवा तज्ञांचा सल्ला घ्या."
        : "AI मॉडेलने पानाच्या नमुन्यावरून हा प्राथमिक अंदाज दिला आहे.",
      requires_expert_confirmation: !isHealthy,
      problem_overview: params.knowledgeSymptoms ?? "पानावरील दृश्य लक्षणांचे प्राथमिक विश्लेषण केले आहे.",
      symptoms: params.knowledgeSymptoms ? [params.knowledgeSymptoms] : ["पानावरील डाग, रंग बदल किंवा करपा लक्षणांची तपासणी करा."],
      early_signs: ["पानावर लहान डाग किंवा पिवळसरपणा दिसणे."],
      progression_signs: ["लक्षणे शेजारील पानांवर पसरणे किंवा पान सुकणे."],
      possible_causes: ["बुरशीजन्य, जिवाणूजन्य किंवा हवामान ताण (नक्की कारणासाठी तज्ञ तपासणी आवश्यक)."],
      crop_impact: ["वेळेवर नियंत्रण न केल्यास प्रकाशसंश्लेषण आणि उत्पादनावर परिणाम होऊ शकतो."],
      immediate_actions: [
        "प्रभावित झाडाची आणि जवळच्या रोपांची पाहणी करा.",
        "अतिशय खराब झालेली पाने सुरक्षितपणे वेगळी करा.",
        "अतिरिक्त पाणी देणे टाळा आणि हवा खेळती राहील याची काळजी घ्या.",
      ],
      organic_treatments: params.knowledgePrevention
        ? [params.knowledgePrevention]
        : ["संतुलित अन्नद्रव्ये आणि स्वच्छ शेती पद्धती वापरा."],
      chemical_guidance: {
        applicable: false,
        note: "अधिकृत तपासणीशिवाय कोणतेही रासायनिक कीटकनाशक किंवा मात्रा सुचवली जात नाही.",
        active_ingredient: null,
        purpose: null,
        application_method: null,
        safety_precautions: [
          "फवारणी करताना हातमोजे, मास्क आणि संरक्षक कपडे वापरा.",
          "औषधे लहान मुले आणि जनावरांपासून दूर सुरक्षित ठिकाणी ठेवा.",
          "लेबलवरील अधिकृत सूचना आणि प्रमाण नेहमी पाळा.",
        ],
        expert_consultation_advice: "अचूक औषध आणि मात्रेसाठी जवळच्या कृषी विज्ञान केंद्र (KVK) किंवा कृषी अधिकाऱ्यांचा सल्ला घ्या.",
      },
      next_action_plan: {
        immediate: ["प्रभावित रोपांची तपासणी करा आणि स्वच्छ प्रकाशात नोंद घ्या."],
        next_3_days: ["रोगाची लक्षणे शेजारील झाडांवर पसरत आहेत का ते पहा."],
        next_7_days: ["लक्षणे कायम राहिल्यास कृषी अधिकाऱ्यांशी संपर्क साधा."],
        follow_up: "३ ते ५ दिवसांनी त्याच पानाचा किंवा रोपाचा पुन्हा स्कॅन घ्या.",
      },
      safety_disclaimer:
        params.knowledgeSafetyNote ??
        "ही माहिती केवळ प्राथमिक AI मार्गदर्शनासाठी आहे. कोणतीही फवारणी करण्यापूर्वी अधिकृत उत्पादन लेबल आणि KVK सल्ला तपासा.",
    };
  }

  if (params.language === "hi") {
    return {
      language: "hi",
      localized_title: isUncertain ? "प्रारंभिक जांच — विशेषज्ञ सलाह आवश्यक" : issueLabel,
      scientific_name: null,
      category: isHealthy ? "स्वस्थ" : isUncertain ? "अनिश्चित" : "फसल रोग जांच",
      severity_level: isUncertain ? "unknown" : isHealthy ? "low" : "moderate",
      severity_reason: isUncertain
        ? "फोटो की स्पष्टता या AI विश्वास कम होने के कारण गंभीरता तय नहीं की जा सकी।"
        : isHealthy
          ? "पत्ती पर रोग के स्पष्ट लक्षण नहीं दिखे।"
          : "प्रारंभिक AI जांच में संभावित लक्षण दिखे हैं; खेत में प्रत्यक्ष जांच आवश्यक है।",
      affected_part: "पत्ती",
      summary:
        params.knowledgeAdvisory ??
        (isUncertain
          ? "इस फोटो से विश्वसनीय पहचान नहीं हो सकी। कृपया साफ प्राकृतिक रोशनी में पत्ती की नजदीकी फोटो लें।"
          : `पत्ती पर ${issueLabel} के संभावित लक्षण दिखे हैं। यह केवल प्रारंभिक AI जांच है।`),
      confidence_explanation: isUncertain
        ? "AI विश्वास कम है; कृपया साफ फोटो लें या विशेषज्ञ से सलाह लें।"
        : "AI मॉडल ने पत्ती के पैटर्न के आधार पर यह प्रारंभिक अनुमान दिया है।",
      requires_expert_confirmation: !isHealthy,
      problem_overview: params.knowledgeSymptoms ?? "पत्ती के दृश्य लक्षणों का प्रारंभिक विश्लेषण किया गया है।",
      symptoms: params.knowledgeSymptoms ? [params.knowledgeSymptoms] : ["पत्ती पर धब्बे, रंग बदलाव या झुलसा लक्षण देखें।"],
      early_signs: ["पत्ती पर छोटे धब्बे या पीलापन दिखना।"],
      progression_signs: ["लक्षण पास की पत्तियों पर फैलना या पत्ती सूखना।"],
      possible_causes: ["फफूंद, जीवाणु या मौसम तनाव (सटीक कारण के लिए विशेषज्ञ जांच जरूरी)।"],
      crop_impact: ["समय पर ध्यान न देने पर पौधे की बढ़वार और उपज प्रभावित हो सकती है।"],
      immediate_actions: [
        "प्रभावित पौधे और आसपास के पौधों की जांच करें।",
        "अधिक खराब पत्तियों को सावधानी से अलग करें।",
        "अनावश्यक सिंचाई से बचें और हवा का प्रवाह बनाए रखें।",
      ],
      organic_treatments: params.knowledgePrevention
        ? [params.knowledgePrevention]
        : ["संतुलित पोषण और स्वच्छ कृषि पद्धतियाँ अपनाएँ।"],
      chemical_guidance: {
        applicable: false,
        note: "बिना अधिकृत पुष्टि के कोई रासायनिक दवा या मात्रा सुझाई नहीं जाती।",
        active_ingredient: null,
        purpose: null,
        application_method: null,
        safety_precautions: [
          "छिड़काव के समय दस्ताने, मास्क और सुरक्षात्मक कपड़े पहनें।",
          "दवाओं को बच्चों और पशुओं से दूर सुरक्षित रखें।",
          "हमेशा उत्पाद के लेबल और स्थानीय नियमों का पालन करें।",
        ],
        expert_consultation_advice: "सही दवा और मात्रा के लिए नजदीकी कृषि विज्ञान केंद्र (KVK) या कृषि अधिकारी से संपर्क करें।",
      },
      next_action_plan: {
        immediate: ["प्रभावित पौधों की जांच करें और लक्षण नोट करें।"],
        next_3_days: ["देखें कि लक्षण अन्य पौधों में तो नहीं फैल रहे हैं।"],
        next_7_days: ["समस्या बनी रहने पर कृषि विशेषज्ञ से सलाह लें।"],
        follow_up: "3 से 5 दिनों में दोबारा पत्ती स्कैन करें।",
      },
      safety_disclaimer:
        params.knowledgeSafetyNote ??
        "यह केवल प्रारंभिक AI मार्गदर्शन है। किसी भी छिड़काव से पहले उत्पाद लेबल और KVK की सलाह अवश्य लें।",
    };
  }

  return {
    language: "en",
    localized_title: isUncertain ? "Preliminary Screening — Expert Review Needed" : issueLabel,
    scientific_name: null,
    category: isHealthy ? "Healthy" : isUncertain ? "Uncertain" : "Leaf Disease Screening",
    severity_level: isUncertain ? "unknown" : isHealthy ? "low" : "moderate",
    severity_reason: isUncertain
      ? "Severity cannot be confirmed because visual certainty or image clarity is low."
      : isHealthy
        ? "No obvious disease symptoms detected on this leaf."
        : "Preliminary screening suggests visible stress or disease; field inspection is recommended.",
    affected_part: "Leaf",
    summary:
      params.knowledgeAdvisory ??
      (isUncertain
        ? "Unable to identify reliably from this image. Please capture a clear, well-lit close-up of a single leaf."
        : `Preliminary AI screening detected signs consistent with ${issueLabel}. Confirm in the field before treatment.`),
    confidence_explanation: isUncertain
      ? "Model certainty is low; retake a sharper photo or consult an agricultural expert."
      : "AI confidence reflects visual pattern similarity, not a confirmed agronomic diagnosis.",
    requires_expert_confirmation: !isHealthy,
    problem_overview: params.knowledgeSymptoms ?? "Initial visual screening of the submitted crop leaf image.",
    symptoms: params.knowledgeSymptoms ? [params.knowledgeSymptoms] : ["Check leaves for spots, discoloration, lesions, or wilting."],
    early_signs: ["Small isolated spots or mild yellowing on lower/outer leaves."],
    progression_signs: ["Lesions expanding or spreading to neighboring leaves."],
    possible_causes: ["Fungal, bacterial, viral, pest, or environmental stress (requires field confirmation)."],
    crop_impact: ["Unchecked leaf damage can reduce photosynthesis and yield potential."],
    immediate_actions: [
      "Inspect the affected plant and neighboring plants closely.",
      "Remove severely damaged leaves carefully where practical.",
      "Avoid over-irrigation and improve airflow around plants.",
    ],
    organic_treatments: params.knowledgePrevention
      ? [params.knowledgePrevention]
      : ["Maintain field sanitation, balanced nutrition, and proper spacing."],
    chemical_guidance: {
      applicable: false,
      note: "No chemical product or dosage is recommended without confirmed crop and disease verification.",
      active_ingredient: null,
      purpose: null,
      application_method: null,
      safety_precautions: [
        "Wear protective gloves, mask, and eye protection during any spray.",
        "Store agricultural products safely away from children and livestock.",
        "Always follow the registered product label and local regulations.",
      ],
      expert_consultation_advice: "Consult your local KVK, agricultural officer, or university extension center before applying chemicals.",
    },
    next_action_plan: {
      immediate: ["Inspect affected plants and isolate severely damaged leaves if needed."],
      next_3_days: ["Monitor nearby plants for spread and check soil moisture."],
      next_7_days: ["Consult a KVK or agricultural officer if symptoms persist or worsen."],
      follow_up: "Take a follow-up leaf scan in 3–5 days to track changes.",
    },
    safety_disclaimer:
      params.knowledgeSafetyNote ??
      "This report is AI-assisted decision support, not a confirmed diagnosis. Always follow official product labels and KVK guidance.",
  };
}
