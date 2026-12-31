import { FastifyInstance } from "fastify";
import { AuthenticatedUser } from "../middleware/auth.js";
import { FarmRepository } from "../repositories/farmRepo.js";
import { farmCreateSchema, farmUpdateSchema, uuidSchema } from "../schemas/api.js";
import { SettingsService } from "../services/settingsService.js";
import { NotFoundError, ValidationError } from "../utils/errors.js";

export function registerFarmRoutes(
  app: FastifyInstance,
  authenticate: (authHeader: string | undefined) => Promise<AuthenticatedUser>,
  farmRepo: FarmRepository,
  settingsService?: SettingsService,
): void {
  app.get("/api/v1/farms", async (request) => {
    const user = await authenticate(request.headers.authorization);
    return farmRepo.listByOwner(user.userId, user.accessToken);
  });

  app.post("/api/v1/farms", async (request, reply) => {
    const user = await authenticate(request.headers.authorization);
    const parsed = farmCreateSchema.safeParse(request.body);
    if (!parsed.success) {
      throw new ValidationError("Request validation failed", parsed.error.flatten());
    }
    if (settingsService) {
      const effective = await settingsService.getEffectiveSettings();
      const existingFarms = await farmRepo.listByOwner(user.userId, user.accessToken);
      if (existingFarms.length >= effective.farmers.max_farms_per_farmer) {
        throw new ValidationError(
          `Maximum farm limit (${effective.farmers.max_farms_per_farmer}) reached for your account.`,
        );
      }
    }
    const created = await farmRepo.create(user.userId, user.accessToken, parsed.data);
    return reply.code(201).send(created);
  });

  app.get<{ Params: { farm_id: string } }>("/api/v1/farms/:farm_id", async (request) => {
    const user = await authenticate(request.headers.authorization);
    const idOk = uuidSchema.safeParse(request.params.farm_id);
    if (!idOk.success) throw new ValidationError("Invalid farm_id UUID");

    const farm = await farmRepo.getByIdAndOwner(idOk.data, user.userId, user.accessToken);
    if (!farm) throw new NotFoundError("Farm");
    return farm;
  });

  app.put<{ Params: { farm_id: string } }>("/api/v1/farms/:farm_id", async (request) => {
    const user = await authenticate(request.headers.authorization);
    const idOk = uuidSchema.safeParse(request.params.farm_id);
    if (!idOk.success) throw new ValidationError("Invalid farm_id UUID");

    const parsed = farmUpdateSchema.safeParse(request.body);
    if (!parsed.success) {
      throw new ValidationError("Request validation failed", parsed.error.flatten());
    }
    return farmRepo.update(idOk.data, user.userId, user.accessToken, parsed.data);
  });

  app.delete<{ Params: { farm_id: string } }>(
    "/api/v1/farms/:farm_id",
    async (request, reply) => {
      const user = await authenticate(request.headers.authorization);
      const idOk = uuidSchema.safeParse(request.params.farm_id);
      if (!idOk.success) throw new ValidationError("Invalid farm_id UUID");

      await farmRepo.softDelete(idOk.data, user.userId, user.accessToken);
      return reply.code(204).send();
    },
  );
}
