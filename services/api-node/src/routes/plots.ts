import { FastifyInstance } from "fastify";
import { AuthenticatedUser } from "../middleware/auth.js";
import { FarmRepository } from "../repositories/farmRepo.js";
import { PlotRepository } from "../repositories/plotRepo.js";
import { plotCreateSchema, plotUpdateSchema, uuidSchema } from "../schemas/api.js";
import { NotFoundError, ValidationError } from "../utils/errors.js";

export function registerPlotRoutes(
  app: FastifyInstance,
  authenticate: (authHeader: string | undefined) => Promise<AuthenticatedUser>,
  plotRepo: PlotRepository,
  farmRepo: FarmRepository,
): void {
  app.get<{ Params: { farm_id: string } }>(
    "/api/v1/farms/:farm_id/plots",
    async (request) => {
      const user = await authenticate(request.headers.authorization);
      const idOk = uuidSchema.safeParse(request.params.farm_id);
      if (!idOk.success) throw new ValidationError("Invalid farm_id UUID");
      const farm = await farmRepo.getByIdAndOwner(idOk.data, user.userId, user.accessToken);
      if (!farm) throw new NotFoundError("Farm");
      return plotRepo.listByFarmAndOwner(idOk.data, user.userId, user.accessToken);
    },
  );

  app.post<{ Params: { farm_id: string } }>(
    "/api/v1/farms/:farm_id/plots",
    async (request, reply) => {
      const user = await authenticate(request.headers.authorization);
      const idOk = uuidSchema.safeParse(request.params.farm_id);
      if (!idOk.success) throw new ValidationError("Invalid farm_id UUID");
      const farm = await farmRepo.getByIdAndOwner(idOk.data, user.userId, user.accessToken);
      if (!farm) throw new NotFoundError("Farm");

      const parsed = plotCreateSchema.safeParse(request.body);
      if (!parsed.success) {
        throw new ValidationError("Request validation failed", parsed.error.flatten());
      }
      const created = await plotRepo.create(idOk.data, user.userId, user.accessToken, parsed.data);
      return reply.code(201).send(created);
    },
  );

  app.get<{ Params: { plot_id: string } }>("/api/v1/plots/:plot_id", async (request) => {
    const user = await authenticate(request.headers.authorization);
    const idOk = uuidSchema.safeParse(request.params.plot_id);
    if (!idOk.success) throw new ValidationError("Invalid plot_id UUID");
    const plot = await plotRepo.getByIdAndOwner(idOk.data, user.userId, user.accessToken);
    if (!plot) throw new NotFoundError("Plot");
    return plot;
  });

  app.put<{ Params: { plot_id: string } }>("/api/v1/plots/:plot_id", async (request) => {
    const user = await authenticate(request.headers.authorization);
    const idOk = uuidSchema.safeParse(request.params.plot_id);
    if (!idOk.success) throw new ValidationError("Invalid plot_id UUID");
    const parsed = plotUpdateSchema.safeParse(request.body);
    if (!parsed.success) {
      throw new ValidationError("Request validation failed", parsed.error.flatten());
    }
    return plotRepo.update(idOk.data, user.userId, user.accessToken, parsed.data);
  });

  app.delete<{ Params: { plot_id: string } }>(
    "/api/v1/plots/:plot_id",
    async (request, reply) => {
      const user = await authenticate(request.headers.authorization);
      const idOk = uuidSchema.safeParse(request.params.plot_id);
      if (!idOk.success) throw new ValidationError("Invalid plot_id UUID");
      await plotRepo.softDelete(idOk.data, user.userId, user.accessToken);
      return reply.code(204).send();
    },
  );
}
