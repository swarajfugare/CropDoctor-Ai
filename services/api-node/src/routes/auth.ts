import { FastifyInstance } from "fastify";
import { AuthenticatedUser } from "../middleware/auth.js";
import { ProfileRepository } from "../repositories/profileRepo.js";

export function registerAuthRoutes(
  app: FastifyInstance,
  authenticate: (authHeader: string | undefined) => Promise<AuthenticatedUser>,
  profileRepo: ProfileRepository,
): void {
  app.get("/api/v1/auth/me", async (request) => {
    const user = await authenticate(request.headers.authorization);
    const profile = await profileRepo.getById(user.userId, user.accessToken);
    if (!profile) {
      return {
        user_id: user.userId,
        email: user.email,
        role: "farmer",
        is_active: true,
        preferred_language: "en",
        full_name: null,
        profile_exists: false,
      };
    }
    return {
      user_id: user.userId,
      email: user.email,
      role: profile.role,
      is_active: profile.is_active,
      preferred_language: profile.preferred_language,
      full_name: profile.full_name,
      profile_exists: true,
    };
  });
}
