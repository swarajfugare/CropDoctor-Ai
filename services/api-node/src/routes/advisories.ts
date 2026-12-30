import { FastifyInstance } from "fastify";
import { AdvisoryRepository } from "../repositories/reportsAdvisoryRepo.js";
import { uuidSchema } from "../schemas/api.js";
import { NotFoundError, ValidationError } from "../utils/errors.js";

export function registerAdvisoryRoutes(
  app: FastifyInstance,
  advisoryRepo: AdvisoryRepository,
): void {
  app.get<{ Querystring: { language?: string; crop_name?: string } }>(
    "/api/v1/advisories",
    async (request) => {
      const { language, crop_name } = request.query;
      const lang = language === "hi" || language === "mr" ? language : "en";
      return advisoryRepo.listApproved({ language: lang, crop_name });
    },
  );

  app.get<{ Params: { advisory_id: string } }>(
    "/api/v1/advisories/:advisory_id",
    async (request) => {
      const idOk = uuidSchema.safeParse(request.params.advisory_id);
      if (!idOk.success) throw new ValidationError("Invalid advisory_id UUID");
      const item = await advisoryRepo.getApprovedById(idOk.data);
      if (!item) throw new NotFoundError("Advisory");
      return item;
    },
  );
}
