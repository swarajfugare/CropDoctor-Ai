import { SignJWT } from "jose";
import { describe, expect, it } from "vitest";
import { buildApp } from "../src/app.js";
import { loadConfig } from "../src/config/env.js";
import { OpenMeteoWeatherService } from "../src/services/weatherService.js";

const JWT_SECRET = "test-secret-key-at-least-32-chars-long";

async function signJwt(sub: string) {
  const key = new TextEncoder().encode(JWT_SECRET);
  const now = Math.floor(Date.now() / 1000);
  return new SignJWT({ email: `${sub}@example.com`, role: "authenticated" })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(sub)
    .setAudience("authenticated")
    .setIssuedAt(now - 60)
    .setExpirationTime(now + 3600)
    .sign(key);
}

describe("Phase 12 Weather & Intelligence Foundation", () => {
  it("fetches weather from Open-Meteo and degrades gracefully when unavailable", async () => {
    const emptySvc = new OpenMeteoWeatherService();
    const emptyRes = await emptySvc.fetchForLocation("");
    expect(emptyRes.available).toBe(false);
    expect(emptyRes.reason).toContain("No farm or profile location");

    const mockFetch: typeof fetch = async (url) => {
      const s = String(url);
      if (s.includes("geocoding-api")) {
        return new Response(
          JSON.stringify({
            results: [{ latitude: 18.52, longitude: 73.85, name: "Pune", admin1: "Maharashtra" }],
          }),
          { status: 200 },
        );
      }
      return new Response(
        JSON.stringify({
          current: {
            temperature_2m: 28.4,
            relative_humidity_2m: 62,
            precipitation: 0,
            wind_speed_10m: 9.5,
          },
        }),
        { status: 200 },
      );
    };

    const okSvc = new OpenMeteoWeatherService(
      "https://api.open-meteo.com/v1",
      "https://geocoding-api.open-meteo.com/v1",
      mockFetch,
    );
    const okRes = await okSvc.fetchForLocation("Pune, Maharashtra");
    expect(okRes.available).toBe(true);
    expect(okRes.temperature_c).toBe(28.4);
    expect(okRes.humidity_pct).toBe(62);
    expect(okRes.location_label).toBe("Pune, Maharashtra");

    const failingSvc = new OpenMeteoWeatherService(
      "https://api.open-meteo.com/v1",
      "https://geocoding-api.open-meteo.com/v1",
      async () => {
        throw new Error("network down");
      },
    );
    const failRes = await failingSvc.fetchForLocation("Pune");
    expect(failRes.available).toBe(false);
    expect(failRes.temperature_c).toBeNull();
  });

  it("enforces authentication on GET /api/v1/intelligence/overview", async () => {
    const app = await buildApp({
      config: loadConfig({ NODE_ENV: "test", SUPABASE_JWT_SECRET: JWT_SECRET }),
    });
    const unauth = await app.inject({ method: "GET", url: "/api/v1/intelligence/overview" });
    expect(unauth.statusCode).toBe(401);

    // Authenticated user without live Supabase returns 503 SUPABASE_NOT_CONFIGURED (never 200 fake data)
    const token = await signJwt("11111111-1111-4111-8111-111111111111");
    const noDb = await app.inject({
      method: "GET",
      url: "/api/v1/intelligence/overview",
      headers: { authorization: `Bearer ${token}` },
    });
    expect(noDb.statusCode).toBe(503);
  });
});
