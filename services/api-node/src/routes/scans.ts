import crypto from "node:crypto";
import { FastifyInstance } from "fastify";
import { NodeApiConfig } from "../config/env.js";
import { AuthenticatedUser } from "../middleware/auth.js";
import { CropRepository } from "../repositories/cropRepo.js";
import { FarmRepository } from "../repositories/farmRepo.js";
import { PlotRepository } from "../repositories/plotRepo.js";
import {
  AdvisoryContentRecord,
  DiseaseKnowledgeRecord,
  DuplicateClientRecordError,
  ScanReportRecord,
  ScanRepository,
} from "../repositories/scanRepo.js";
import {
  scanAnalyzeFieldsSchema,
  scanFeedbackCreateSchema,
  uuidSchema,
} from "../schemas/api.js";
import { GeminiCropAdapter } from "../services/geminiAdapter.js";
import { StorageService } from "../services/storageService.js";
import {
  BadRequestError,
  NotFoundError,
  PayloadTooLargeError,
  UnsupportedMediaTypeError,
  ValidationError,
} from "../utils/errors.js";

const MIME_TO_EXT: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

function hasValidImageMagicBytes(data: Buffer, contentType: string): boolean {
  if (contentType === "image/jpeg") {
    return data.length >= 3 && data[0] === 0xff && data[1] === 0xd8 && data[2] === 0xff;
  }
  if (contentType === "image/png") {
    return (
      data.length >= 8 &&
      data.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
    );
  }
  if (contentType === "image/webp") {
    return (
      data.length >= 12 &&
      data.subarray(0, 4).toString("ascii") === "RIFF" &&
      data.subarray(8, 12).toString("ascii") === "WEBP"
    );
  }
  return false;
}

function normalizeLanguage(lang: unknown): "en" | "hi" | "mr" {
  return lang === "hi" || lang === "mr" ? lang : "en";
}

export async function formatScanResponse(params: {
  scan: ScanReportRecord;
  language: string;
  accessToken: string;
  scanRepo: ScanRepository;
  cropRepo: CropRepository;
  storageService: StorageService;
  cropName?: string | null;
  disease?: DiseaseKnowledgeRecord | null;
  advisory?: AdvisoryContentRecord | null;
}) {
  const { scan, language, accessToken, scanRepo, cropRepo, storageService } = params;
  const meta = (scan.inference_meta ?? {}) as Record<string, unknown>;

  let disease = params.disease ?? null;
  let advisory = params.advisory ?? null;
  if (!disease && !scan.is_low_confidence) {
    const knowledge = await scanRepo.findPublishedKnowledge(
      scan.predicted_issue,
      language,
      accessToken,
    );
    disease = knowledge.disease;
    advisory = knowledge.advisory;
  }

  let cropName = params.cropName ?? null;
  if (cropName === null && scan.crop_id) {
    const crop = await cropRepo.getByIdAndOwner(scan.crop_id, scan.owner_id, accessToken);
    cropName = crop?.crop_name ?? null;
  }

  const storageUploaded = meta.storage_uploaded !== false;
  const signedImageUrl = storageUploaded
    ? await storageService.createSignedUrl(scan.image_path)
    : null;

  return {
    id: scan.id,
    owner_id: scan.owner_id,
    farm_id: scan.farm_id,
    plot_id: scan.plot_id,
    crop_id: scan.crop_id,
    crop_name: cropName,
    predicted_issue: scan.predicted_issue,
    confidence: scan.confidence,
    is_low_confidence: scan.is_low_confidence,
    model_ready: Boolean(meta.model_ready ?? false),
    model_version: scan.model_version,
    review_status: scan.review_status,
    limitations:
      typeof meta.limitations === "string"
        ? meta.limitations
        : "AI screening is decision support, not a guaranteed diagnosis.",
    farmer_notes: scan.farmer_notes,
    signed_image_url: signedImageUrl,
    image_path: scan.image_path,
    quality: meta.quality ?? null,
    top_predictions: Array.isArray(meta.top_predictions) ? meta.top_predictions : [],
    advisory: disease
      ? {
          disease_id: disease.id,
          crop_name: disease.crop_name,
          disease_name: disease.disease_name,
          symptoms: disease.symptoms,
          prevention: disease.prevention,
          advisory: advisory ? advisory.content : disease.advisory,
          safety_note: advisory ? advisory.safety_note : null,
          source_url: disease.source_url,
          reviewed_by: disease.reviewed_by,
          reviewed_at: disease.reviewed_at,
          language: disease.language,
        }
      : null,
    created_at: scan.created_at,
  };
}

export function registerScanRoutes(
  app: FastifyInstance,
  cfg: NodeApiConfig,
  authenticate: (authHeader: string | undefined) => Promise<AuthenticatedUser>,
  deps: {
    scanRepo: ScanRepository;
    farmRepo: FarmRepository;
    plotRepo: PlotRepository;
    cropRepo: CropRepository;
    storageService: StorageService;
    geminiAdapter: GeminiCropAdapter;
  },
): void {
  const { scanRepo, farmRepo, plotRepo, cropRepo, storageService, geminiAdapter } = deps;

  app.post("/api/v1/scans/analyze", async (request, reply) => {
    const user = await authenticate(request.headers.authorization);
    if (!request.isMultipart()) {
      throw new ValidationError("Expected multipart/form-data request");
    }

    let imageBytes: Buffer | null = null;
    let imageMime = "";
    const rawFields: Record<string, string> = {};

    try {
      for await (const part of request.parts()) {
        if (part.type === "file") {
          if (part.fieldname === "image") {
            imageMime = (part.mimetype ?? "").toLowerCase().split(";")[0].trim();
            imageBytes = await part.toBuffer();
          } else {
            await part.toBuffer();
          }
        } else {
          rawFields[part.fieldname] = String(part.value ?? "");
        }
      }
    } catch (err) {
      const code = (err as { code?: string })?.code;
      if (code === "FST_REQ_FILE_TOO_LARGE") {
        throw new PayloadTooLargeError(
          "INVALID_IMAGE_SIZE",
          `Image must be non-empty and at most ${Math.round(cfg.maxUploadSizeBytes / (1024 * 1024))} MB.`,
        );
      }
      throw err;
    }

    const parsedFields = scanAnalyzeFieldsSchema.safeParse({
      farm_id: rawFields.farm_id,
      plot_id: rawFields.plot_id || undefined,
      crop_id: rawFields.crop_id || undefined,
      client_record_id: rawFields.client_record_id || undefined,
      farmer_notes: rawFields.farmer_notes || undefined,
      language: normalizeLanguage(rawFields.language),
    });
    if (!parsedFields.success) {
      throw new ValidationError("Request validation failed", parsedFields.error.flatten());
    }
    const fields = parsedFields.data;

    // 1. Verify ownership of farm / plot / crop (never trust client owner_id)
    const farm = await farmRepo.getByIdAndOwner(fields.farm_id, user.userId, user.accessToken);
    if (!farm) throw new NotFoundError("Farm");

    let cropName: string | null = null;
    if (fields.plot_id) {
      const plot = await plotRepo.getByIdAndOwner(fields.plot_id, user.userId, user.accessToken);
      if (!plot || plot.farm_id !== fields.farm_id) throw new NotFoundError("Plot");
    }
    if (fields.crop_id) {
      const crop = await cropRepo.getByIdAndOwner(fields.crop_id, user.userId, user.accessToken);
      if (!crop || (fields.plot_id && crop.plot_id !== fields.plot_id)) {
        throw new NotFoundError("Crop");
      }
      cropName = crop.crop_name;
    }

    // 2. Idempotency check (scan_reports.client_record_id exists in 0001_initial_schema.sql)
    if (fields.client_record_id) {
      const existing = await scanRepo.getByClientRecordId(
        user.userId,
        fields.client_record_id,
        user.accessToken,
      );
      if (existing) {
        return reply.code(201).send(
          await formatScanResponse({
            scan: existing,
            language: fields.language,
            accessToken: user.accessToken,
            scanRepo,
            cropRepo,
            storageService,
            cropName,
          }),
        );
      }
    }

    // 3. Validate uploaded image MIME type, size, and magic bytes
    if (!imageBytes) {
      throw new ValidationError("Image file is required");
    }
    if (!MIME_TO_EXT[imageMime]) {
      throw new UnsupportedMediaTypeError(
        "UNSUPPORTED_IMAGE_TYPE",
        "Unsupported image format. Upload JPEG, PNG, or WebP.",
      );
    }
    if (imageBytes.length === 0 || imageBytes.length > cfg.maxUploadSizeBytes) {
      throw new PayloadTooLargeError(
        "INVALID_IMAGE_SIZE",
        `Image must be non-empty and at most ${Math.round(cfg.maxUploadSizeBytes / (1024 * 1024))} MB.`,
      );
    }
    if (!hasValidImageMagicBytes(imageBytes, imageMime)) {
      throw new BadRequestError(
        "INVALID_IMAGE_CONTENT",
        "Uploaded file content does not match the declared image type.",
      );
    }

    // 4. Server-side Gemini Vision screening with honest abstention
    const result = await geminiAdapter.analyzeLeafImage({
      imageBytes,
      mimeType: imageMime,
      cropHint: cropName,
    });

    // 5. Generate safe server-owned storage path (never trust client-supplied paths)
    const scanId = crypto.randomUUID();
    const ext = MIME_TO_EXT[imageMime];
    const objectPath = `${user.userId}/${scanId}.${ext}`;
    const uploaded = await storageService.uploadPrivateImage(objectPath, imageBytes, imageMime);

    // 6. Lookup published knowledge only when confident
    let disease: DiseaseKnowledgeRecord | null = null;
    let advisory: AdvisoryContentRecord | null = null;
    if (!result.is_low_confidence) {
      const knowledge = await scanRepo.findPublishedKnowledge(
        result.predicted_issue,
        fields.language,
        user.accessToken,
      );
      disease = knowledge.disease;
      advisory = knowledge.advisory;
    }

    const cleanupOrphanedImage = async () => {
      if (!uploaded || !objectPath.startsWith(`${user.userId}/`)) return;
      try {
        const removed = await storageService.deletePrivateImage(objectPath);
        if (!removed) {
          request.log.warn({ scan_id: scanId }, "Failed to clean up orphaned scan image");
        }
      } catch {
        request.log.warn({ scan_id: scanId }, "Orphaned scan image cleanup threw an error");
      }
    };

    let saved: ScanReportRecord;
    try {
      saved = await scanRepo.createScan(user.accessToken, {
        id: scanId,
        owner_id: user.userId,
        farm_id: fields.farm_id,
        plot_id: fields.plot_id ?? null,
        crop_id: fields.crop_id ?? null,
        disease_id: disease?.id ?? null,
        client_record_id: fields.client_record_id ?? null,
        image_path: objectPath,
        predicted_issue: result.predicted_issue,
        confidence:
          result.confidence !== null ? Math.round(result.confidence * 10000) / 10000 : null,
        model_version: result.model_version,
        is_low_confidence: result.is_low_confidence,
        review_status: result.is_low_confidence ? "pending_review" : "unreviewed",
        farmer_notes: fields.farmer_notes?.trim() || null,
        inference_meta: {
          model_ready: true,
          limitations: result.limitations,
          abstain_reason: result.abstain_reason,
          quality: null,
          top_predictions: [],
          storage_uploaded: uploaded,
        },
      });
    } catch (err) {
      await cleanupOrphanedImage();
      if (err instanceof DuplicateClientRecordError && fields.client_record_id) {
        const existing = await scanRepo.getByClientRecordId(
          user.userId,
          fields.client_record_id,
          user.accessToken,
        );
        if (existing) {
          return reply.code(201).send(
            await formatScanResponse({
              scan: existing,
              language: fields.language,
              accessToken: user.accessToken,
              scanRepo,
              cropRepo,
              storageService,
              cropName,
            }),
          );
        }
      }
      throw err;
    }

    return reply.code(201).send(
      await formatScanResponse({
        scan: saved,
        language: fields.language,
        accessToken: user.accessToken,
        scanRepo,
        cropRepo,
        storageService,
        cropName,
        disease,
        advisory,
      }),
    );
  });

  app.get<{
    Querystring: { farm_id?: string; plot_id?: string; crop_id?: string; language?: string };
  }>("/api/v1/scans", async (request) => {
    const user = await authenticate(request.headers.authorization);
    const { farm_id, plot_id, crop_id, language } = request.query;
    if (farm_id && !uuidSchema.safeParse(farm_id).success) {
      throw new ValidationError("Invalid farm_id UUID");
    }
    if (plot_id && !uuidSchema.safeParse(plot_id).success) {
      throw new ValidationError("Invalid plot_id UUID");
    }
    if (crop_id && !uuidSchema.safeParse(crop_id).success) {
      throw new ValidationError("Invalid crop_id UUID");
    }
    const lang = normalizeLanguage(language);
    const scans = await scanRepo.listScans(user.userId, user.accessToken, {
      farm_id,
      plot_id,
      crop_id,
    });
    return Promise.all(
      scans.map((scan) =>
        formatScanResponse({
          scan,
          language: lang,
          accessToken: user.accessToken,
          scanRepo,
          cropRepo,
          storageService,
        }),
      ),
    );
  });

  app.get<{ Params: { scan_id: string }; Querystring: { language?: string } }>(
    "/api/v1/scans/:scan_id",
    async (request) => {
      const user = await authenticate(request.headers.authorization);
      const idOk = uuidSchema.safeParse(request.params.scan_id);
      if (!idOk.success) throw new ValidationError("Invalid scan_id UUID");
      const scan = await scanRepo.getByIdAndOwner(idOk.data, user.userId, user.accessToken);
      if (!scan) throw new NotFoundError("Scan report");
      return formatScanResponse({
        scan,
        language: normalizeLanguage(request.query.language),
        accessToken: user.accessToken,
        scanRepo,
        cropRepo,
        storageService,
      });
    },
  );

  app.post<{ Params: { scan_id: string } }>(
    "/api/v1/scans/:scan_id/feedback",
    async (request, reply) => {
      const user = await authenticate(request.headers.authorization);
      const idOk = uuidSchema.safeParse(request.params.scan_id);
      if (!idOk.success) throw new ValidationError("Invalid scan_id UUID");
      const parsed = scanFeedbackCreateSchema.safeParse(request.body);
      if (!parsed.success) {
        throw new ValidationError("Request validation failed", parsed.error.flatten());
      }
      const scan = await scanRepo.getByIdAndOwner(idOk.data, user.userId, user.accessToken);
      if (!scan) throw new NotFoundError("Scan report");

      const feedback = await scanRepo.createFeedback(
        idOk.data,
        user.userId,
        user.accessToken,
        parsed.data.feedback_type,
        parsed.data.comment ?? null,
      );
      return reply.code(201).send(feedback);
    },
  );
}
