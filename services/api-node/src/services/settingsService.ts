import { NodeApiConfig } from "../config/env.js";
import { SettingsRepository, SettingsSnapshot } from "../repositories/settingsRepo.js";
import {
  DEFAULT_PLATFORM_SETTINGS,
  PlatformSettingsMap,
  SettingsCategory,
} from "../schemas/settings.js";

export class SettingsService {
  private readonly repo: SettingsRepository;
  private cached: PlatformSettingsMap | null = null;
  private cacheExpiresAt = 0;

  constructor(cfg: NodeApiConfig, repo?: SettingsRepository) {
    this.repo = repo ?? new SettingsRepository(cfg);
  }

  invalidateCache(): void {
    this.cached = null;
    this.cacheExpiresAt = 0;
  }

  async getEffectiveSettings(): Promise<PlatformSettingsMap> {
    if (this.cached && Date.now() < this.cacheExpiresAt) {
      return this.cached;
    }
    try {
      const snap = await this.repo.loadAll();
      this.cached = snap.settings;
      this.cacheExpiresAt = Date.now() + 30_000;
      return snap.settings;
    } catch {
      return JSON.parse(JSON.stringify(DEFAULT_PLATFORM_SETTINGS)) as PlatformSettingsMap;
    }
  }

  async getAllForAdmin(accessToken: string): Promise<SettingsSnapshot> {
    const snap = await this.repo.loadAll(accessToken);
    this.cached = snap.settings;
    this.cacheExpiresAt = Date.now() + 30_000;
    return snap;
  }

  async updateCategory<K extends SettingsCategory>(
    accessToken: string,
    adminId: string,
    adminEmail: string | null,
    category: K,
    payload: Record<string, unknown>,
  ) {
    const res = await this.repo.updateCategory(accessToken, adminId, adminEmail, category, payload);
    this.invalidateCache();
    return res;
  }

  async resetCategory<K extends SettingsCategory>(
    accessToken: string,
    adminId: string,
    adminEmail: string | null,
    category: K,
  ) {
    const res = await this.repo.resetCategory(accessToken, adminId, adminEmail, category);
    this.invalidateCache();
    return res;
  }

  async resetKey<K extends SettingsCategory>(
    accessToken: string,
    adminId: string,
    adminEmail: string | null,
    category: K,
    key: string,
  ) {
    const defaults = DEFAULT_PLATFORM_SETTINGS[category] as Record<string, unknown>;
    if (!(key in defaults)) {
      throw new Error(`Unknown setting key '${key}' in category '${category}'.`);
    }
    const res = await this.repo.updateCategory(accessToken, adminId, adminEmail, category, {
      [key]: defaults[key],
    });
    this.invalidateCache();
    return res;
  }

  async listHistory(
    accessToken: string,
    filters: { category?: string; action?: string; q?: string; limit?: number },
  ) {
    return this.repo.listHistory(accessToken, filters);
  }
}
