import { FastifyInstance } from "fastify";
import { AuthenticatedUser } from "../middleware/auth.js";
import { CropRepository } from "../repositories/cropRepo.js";
import { FollowUpRepository } from "../repositories/farmerOpsRepo.js";
import { followUpCreateSchema, followUpUpdateSchema, uuidSchema } from "../schemas/api.js";
import { NotFoundError, ValidationError } from "../utils/errors.js";

export function registerFollowUpRoutes(
  app: FastifyInstance,
  authenticate: (authHeader: string | undefined) => Promise<AuthenticatedUser>,
  followUpRepo: FollowUpRepository,
  cropRepo: CropRepository,
): void {
  app.get<{ Querystring: { crop_id?: string } }>("/api/v1/follow-ups", async (request) => {
    const user = await authenticate(request.headers.authorization);
    const { crop_id } = request.query;
    if (crop_id && !uuidSchema.safeParse(crop_id).success) {
      throw new ValidationError("Invalid crop_id UUID");
    }
    return followUpRepo.listByOwner(user.userId, user.accessToken, crop_id);
  });

  app.post("/api/v1/follow-ups", async (request, reply) => {
    const user = await authenticate(request.headers.authorization);
    const parsed = followUpCreateSchema.safeParse(request.body);
    if (!parsed.success) {
      throw new ValidationError("Request validation failed", parsed.error.flatten());
    }
    const crop = await cropRepo.getByIdAndOwner(parsed.data.crop_id, user.userId, user.accessToken);
    if (!crop) throw new NotFoundError("Crop");

    if (parsed.data.client_record_id && followUpRepo.getByClientRecordId) {
      const existing = await followUpRepo.getByClientRecordId(
        user.userId,
        parsed.data.client_record_id,
        user.accessToken,
      );
      if (existing) return reply.code(201).send(existing);
    }

    const created = await followUpRepo.create(user.userId, user.accessToken, parsed.data);
    return reply.code(201).send(created);
  });

  app.put<{ Params: { follow_up_id: string } }>(
    "/api/v1/follow-ups/:follow_up_id",
    async (request) => {
      const user = await authenticate(request.headers.authorization);
      const idOk = uuidSchema.safeParse(request.params.follow_up_id);
      if (!idOk.success) throw new ValidationError("Invalid follow_up_id UUID");
      const parsed = followUpUpdateSchema.safeParse(request.body);
      if (!parsed.success) {
        throw new ValidationError("Request validation failed", parsed.error.flatten());
      }
      return followUpRepo.update(idOk.data, user.userId, user.accessToken, parsed.data);
    },
  );

  app.delete<{ Params: { follow_up_id: string } }>(
    "/api/v1/follow-ups/:follow_up_id",
    async (request, reply) => {
      const user = await authenticate(request.headers.authorization);
      const idOk = uuidSchema.safeParse(request.params.follow_up_id);
      if (!idOk.success) throw new ValidationError("Invalid follow_up_id UUID");
      await followUpRepo.delete(idOk.data, user.userId, user.accessToken);
      return reply.code(204).send();
    },
  );
}
