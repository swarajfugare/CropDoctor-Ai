import { FastifyInstance } from "fastify";
import { AuthenticatedUser } from "../middleware/auth.js";
import { CropRepository } from "../repositories/cropRepo.js";
import { PlotRepository } from "../repositories/plotRepo.js";
import { cropCreateSchema, cropUpdateSchema, uuidSchema } from "../schemas/api.js";
import { NotFoundError, ValidationError } from "../utils/errors.js";

export function registerCropRoutes(
  app: FastifyInstance,
  authenticate: (authHeader: string | undefined) => Promise<AuthenticatedUser>,
  cropRepo: CropRepository,
  plotRepo: PlotRepository,
): void {
  app.get<{ Params: { plot_id: string } }>(
    "/api/v1/plots/:plot_id/crops",
    async (request) => {
      const user = await authenticate(request.headers.authorization);
      const idOk = uuidSchema.safeParse(request.params.plot_id);
      if (!idOk.success) throw new ValidationError("Invalid plot_id UUID");
      const plot = await plotRepo.getByIdAndOwner(idOk.data, user.userId, user.accessToken);
      if (!plot) throw new NotFoundError("Plot");
      return cropRepo.listByPlotAndOwner(idOk.data, user.userId, user.accessToken);
    },
  );

  app.post<{ Params: { plot_id: string } }>(
    "/api/v1/plots/:plot_id/crops",
    async (request, reply) => {
      const user = await authenticate(request.headers.authorization);
      const idOk = uuidSchema.safeParse(request.params.plot_id);
      if (!idOk.success) throw new ValidationError("Invalid plot_id UUID");
      const plot = await plotRepo.getByIdAndOwner(idOk.data, user.userId, user.accessToken);
      if (!plot) throw new NotFoundError("Plot");

      const parsed = cropCreateSchema.safeParse(request.body);
      if (!parsed.success) {
        throw new ValidationError("Request validation failed", parsed.error.flatten());
      }
      const created = await cropRepo.create(idOk.data, user.userId, user.accessToken, parsed.data);
      return reply.code(201).send(created);
    },
  );

  app.get<{ Params: { crop_id: string } }>("/api/v1/crops/:crop_id", async (request) => {
    const user = await authenticate(request.headers.authorization);
    const idOk = uuidSchema.safeParse(request.params.crop_id);
    if (!idOk.success) throw new ValidationError("Invalid crop_id UUID");
    const crop = await cropRepo.getByIdAndOwner(idOk.data, user.userId, user.accessToken);
    if (!crop) throw new NotFoundError("Crop");
    return crop;
  });

  app.put<{ Params: { crop_id: string } }>("/api/v1/crops/:crop_id", async (request) => {
    const user = await authenticate(request.headers.authorization);
    const idOk = uuidSchema.safeParse(request.params.crop_id);
    if (!idOk.success) throw new ValidationError("Invalid crop_id UUID");
    const parsed = cropUpdateSchema.safeParse(request.body);
    if (!parsed.success) {
      throw new ValidationError("Request validation failed", parsed.error.flatten());
    }
    return cropRepo.update(idOk.data, user.userId, user.accessToken, parsed.data);
  });

  app.delete<{ Params: { crop_id: string } }>(
    "/api/v1/crops/:crop_id",
    async (request, reply) => {
      const user = await authenticate(request.headers.authorization);
      const idOk = uuidSchema.safeParse(request.params.crop_id);
      if (!idOk.success) throw new ValidationError("Invalid crop_id UUID");
      await cropRepo.softDelete(idOk.data, user.userId, user.accessToken);
      return reply.code(204).send();
    },
  );
}
