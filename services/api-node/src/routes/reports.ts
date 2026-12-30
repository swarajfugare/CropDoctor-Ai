import { FastifyInstance } from "fastify";
import { AuthenticatedUser } from "../middleware/auth.js";
import { CropRepository } from "../repositories/cropRepo.js";
import { ReportsRepository } from "../repositories/reportsAdvisoryRepo.js";
import { ScanRepository } from "../repositories/scanRepo.js";
import { isoDateSchema, uuidSchema } from "../schemas/api.js";
import { StorageService } from "../services/storageService.js";
import { NotFoundError, ValidationError } from "../utils/errors.js";
import { formatScanResponse } from "./scans.js";

function validateDateRange(dateFrom?: string, dateTo?: string): void {
  if (dateFrom && !isoDateSchema.safeParse(dateFrom).success) {
    throw new ValidationError("Invalid date_from (expected YYYY-MM-DD)");
  }
  if (dateTo && !isoDateSchema.safeParse(dateTo).success) {
    throw new ValidationError("Invalid date_to (expected YYYY-MM-DD)");
  }
  if (dateFrom && dateTo && dateTo < dateFrom) {
    throw new ValidationError("End date cannot be earlier than start date.");
  }
}

export function registerReportRoutes(
  app: FastifyInstance,
  authenticate: (authHeader: string | undefined) => Promise<AuthenticatedUser>,
  deps: {
    reportsRepo: ReportsRepository;
    scanRepo: ScanRepository;
    cropRepo: CropRepository;
    storageService: StorageService;
  },
): void {
  const { reportsRepo, scanRepo, cropRepo, storageService } = deps;

  app.get<{ Querystring: { date_from?: string; date_to?: string } }>(
    "/api/v1/reports/overview",
    async (request) => {
      const user = await authenticate(request.headers.authorization);
      const { date_from, date_to } = request.query;
      validateDateRange(date_from, date_to);
      return reportsRepo.buildOverview(user.userId, user.accessToken, { date_from, date_to });
    },
  );

  app.get<{
    Querystring: { farm_id?: string; plot_id?: string; crop_id?: string; language?: string };
  }>("/api/v1/reports/scans", async (request) => {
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
    const lang = language === "hi" || language === "mr" ? language : "en";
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

  app.get<{ Querystring: { date_from?: string; date_to?: string } }>(
    "/api/v1/reports/expenses",
    async (request) => {
      const user = await authenticate(request.headers.authorization);
      const { date_from, date_to } = request.query;
      validateDateRange(date_from, date_to);
      return reportsRepo.buildExpenseReport(user.userId, user.accessToken, { date_from, date_to });
    },
  );

  app.get<{ Params: { crop_id: string } }>(
    "/api/v1/reports/crop-health/:crop_id",
    async (request) => {
      const user = await authenticate(request.headers.authorization);
      const idOk = uuidSchema.safeParse(request.params.crop_id);
      if (!idOk.success) throw new ValidationError("Invalid crop_id UUID");
      const timeline = await reportsRepo.buildCropTimeline(
        idOk.data,
        user.userId,
        user.accessToken,
      );
      if (!timeline) throw new NotFoundError("Crop");
      return timeline;
    },
  );
}
