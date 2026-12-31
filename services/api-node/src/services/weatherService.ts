export interface WeatherSnapshot {
  available: boolean;
  provider: string;
  location_label: string | null;
  temperature_c: number | null;
  humidity_pct: number | null;
  precipitation_mm: number | null;
  wind_kmh: number | null;
  fetched_at: string | null;
  reason: string | null;
}

export interface WeatherService {
  fetchForLocation(locationQuery: string | null): Promise<WeatherSnapshot>;
}

export class OpenMeteoWeatherService implements WeatherService {
  constructor(
    private readonly baseUrl: string = "https://api.open-meteo.com/v1",
    private readonly geocodingUrl: string = "https://geocoding-api.open-meteo.com/v1",
    private readonly fetchImpl: typeof fetch = fetch,
  ) {}

  async fetchForLocation(locationQuery: string | null): Promise<WeatherSnapshot> {
    const query = locationQuery?.trim() ?? "";
    if (!query) {
      return {
        available: false,
        provider: "open-meteo",
        location_label: null,
        temperature_c: null,
        humidity_pct: null,
        precipitation_mm: null,
        wind_kmh: null,
        fetched_at: null,
        reason: "No farm or profile location entered.",
      };
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    try {
      const geoRes = await this.fetchImpl(
        `${this.geocodingUrl}/search?name=${encodeURIComponent(query)}&count=1&language=en&format=json`,
        { signal: controller.signal },
      );
      if (!geoRes.ok) {
        return this.unavailable(query, `Geocoding service returned HTTP ${geoRes.status}.`);
      }
      const geoJson = (await geoRes.json()) as {
        results?: Array<{ latitude: number; longitude: number; name: string; admin1?: string }>;
      };
      const place = geoJson.results?.[0];
      if (!place) {
        return this.unavailable(query, "Location could not be matched on Open-Meteo.");
      }

      const wxRes = await this.fetchImpl(
        `${this.baseUrl}/forecast?latitude=${place.latitude}&longitude=${place.longitude}&current=temperature_2m,relative_humidity_2m,precipitation,wind_speed_10m`,
        { signal: controller.signal },
      );
      if (!wxRes.ok) {
        return this.unavailable(query, `Weather service returned HTTP ${wxRes.status}.`);
      }
      const wxJson = (await wxRes.json()) as {
        current?: {
          temperature_2m?: number;
          relative_humidity_2m?: number;
          precipitation?: number;
          wind_speed_10m?: number;
        };
      };
      const cur = wxJson.current;
      if (!cur || typeof cur.temperature_2m !== "number") {
        return this.unavailable(query, "Weather response missing current measurements.");
      }

      const label = [place.name, place.admin1].filter(Boolean).join(", ") || query;
      return {
        available: true,
        provider: "open-meteo",
        location_label: label,
        temperature_c: cur.temperature_2m,
        humidity_pct: cur.relative_humidity_2m ?? null,
        precipitation_mm: cur.precipitation ?? null,
        wind_kmh: cur.wind_speed_10m ?? null,
        fetched_at: new Date().toISOString(),
        reason: null,
      };
    } catch {
      return this.unavailable(query, "Weather service temporarily unreachable.");
    } finally {
      clearTimeout(timer);
    }
  }

  private unavailable(location: string, reason: string): WeatherSnapshot {
    return {
      available: false,
      provider: "open-meteo",
      location_label: location,
      temperature_c: null,
      humidity_pct: null,
      precipitation_mm: null,
      wind_kmh: null,
      fetched_at: null,
      reason,
    };
  }
}
