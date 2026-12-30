import { FastifyInstance } from "fastify";
import { AuthenticatedUser } from "../middleware/auth.js";
import { DiaryRepository } from "../repositories/farmerOpsRepo.js";
import { FarmRepository } from "../repositories/farmRepo.js";
import { diaryCreateSchema, diaryUpdateSchema, isoDateSchema, uuidSchema } from "../schemas/api.js";
import { NotFoundError, ValidationError } from "../utils/errors.js";

export function registerDiaryRoutes(
  app: FastifyInstance,
  authenticate: (authHeader: string | undefined) => Promise<AuthenticatedUser>,
  diaryRepo: DiaryRepository,
  farmRepo: FarmRepository,
): void {
  app.get<{
    Querystring: { farm_id?: string; crop_id?: string; date_from?: string; date_to?: string };
  }>("/api/v1/diary", async (request) => {
    const user = await authenticate(request.headers.authorization);
    const { farm_id, crop_id, date_from, date_to } = request.query;
    if (farm_id && !uuidSchema.safeParse(farm_id).success) {
      throw new ValidationError("Invalid farm_id UUID");
    }
    if (crop_id && !uuidSchema.safeParse(crop_id).success) {
      throw new ValidationError("Invalid crop_id UUID");
    }
    if (date_from && !isoDateSchema.safeParse(date_from).success) {
      throw new ValidationError("Invalid date_from (expected YYYY-MM-DD)");
    }
    if (date_to && !isoDateSchema.safeParse(date_to).success) {
      throw new ValidationError("Invalid date_to (expected YYYY-MM-DD)");
    }
    if (date_from && date_to && date_from > date_to) {
      throw new ValidationError("date_from must not be after date_to");
    }
    return diaryRepo.listByOwner(user.userId, user.accessToken, {
      farm_id,
      crop_id,
      date_from,
      date_to,
    });
  });

  app.post("/api/v1/diary", async (request, reply) => {
    const user = await authenticate(request.headers.authorization);
    const parsed = diaryCreateSchema.safeParse(request.body);
    if (!parsed.success) {
      throw new ValidationError("Request validation failed", parsed.error.flatten());
    }
    const farm = await farmRepo.getByIdAndOwner(parsed.data.farm_id, user.userId, user.accessToken);
    if (!farm) throw new NotFoundError("Farm");

    if (parsed.data.client_record_id && diaryRepo.getByClientRecordId) {
      const existing = await diaryRepo.getByClientRecordId(
        user.userId,
        parsed.data.client_record_id,
        user.accessToken,
      );
      if (existing) return reply.code(201).send(existing);
    }

    const created = await diaryRepo.create(user.userId, user.accessToken, parsed.data);
    return reply.code(201).send(created);
  });

  app.put<{ Params: { entry_id: string } }>("/api/v1/diary/:entry_id", async (request) => {
    const user = await authenticate(request.headers.authorization);
    const idOk = uuidSchema.safeParse(request.params.entry_id);
    if (!idOk.success) throw new ValidationError("Invalid entry_id UUID");
    const parsed = diaryUpdateSchema.safeParse(request.body);
    if (!parsed.success) {
      throw new ValidationError("Request validation failed", parsed.error.flatten());
    }
    return diaryRepo.update(idOk.data, user.userId, user.accessToken, parsed.data);
  });

  app.delete<{ Params: { entry_id: string } }>(
    "/api/v1/diary/:entry_id",
    async (request, reply) => {
      const user = await authenticate(request.headers.authorization);
      const idOk = uuidSchema.safeParse(request.params.entry_id);
      if (!idOk.success) throw new ValidationError("Invalid entry_id UUID");
      await diaryRepo.delete(idOk.data, user.userId, user.accessToken);
      return reply.code(204).send();
    },
  );
}
