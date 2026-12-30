import { FastifyInstance } from "fastify";
import { AuthenticatedUser } from "../middleware/auth.js";
import { ProfileRepository } from "../repositories/profileRepo.js";
import { profileUpdateSchema } from "../schemas/api.js";
import { ForbiddenError, NotFoundError, ValidationError } from "../utils/errors.js";

export function registerProfileRoutes(
  app: FastifyInstance,
  authenticate: (authHeader: string | undefined) => Promise<AuthenticatedUser>,
  profileRepo: ProfileRepository,
): void {
  app.get("/api/v1/profile", async (request) => {
    const user = await authenticate(request.headers.authorization);
    const profile = await profileRepo.getById(user.userId, user.accessToken);
    if (!profile) throw new NotFoundError("Profile");
    if (!profile.is_active) throw new ForbiddenError("Account is inactive or suspended");
    return profile;
  });

  app.put("/api/v1/profile", async (request) => {
    const user = await authenticate(request.headers.authorization);
    const existing = await profileRepo.getById(user.userId, user.accessToken);
    if (!existing) throw new NotFoundError("Profile");
    if (!existing.is_active) throw new ForbiddenError("Account is inactive or suspended");

    const parsed = profileUpdateSchema.safeParse(request.body);
    if (!parsed.success) {
      throw new ValidationError("Request validation failed", parsed.error.flatten());
    }
    return profileRepo.update(user.userId, user.accessToken, parsed.data);
  });
}
