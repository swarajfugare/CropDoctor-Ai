import fs from "node:fs";
import path from "node:path";
import { NodeApiConfig } from "../config/env.js";
import {
  DEFAULT_PLATFORM_SETTINGS,
  PlatformSettingsMap,
  SETTINGS_CATEGORIES,
  SETTINGS_CATEGORY_SCHEMAS,
  SettingsCategory,
} from "../schemas/settings.js";
import { createUserSupabaseClient } from "./supabaseClient.js";
import { ValidationError } from "../utils/errors.js";

export interface SettingsHistoryItem {
  id: string;
  category: string;
  key: string;
  previous_value: unknown;
  new_value: unknown;
  admin_id: string | null;
  admin_email: string | null;
  action: "update" | "reset_category" | "reset_key";
  result: "success" | "failed";
  created_at: string;
}

export interface SettingsSnapshot {
  settings: PlatformSettingsMap;
  defaults: PlatformSettingsMap;
  storage_backend: "supabase" | "local_fallback";
  last_updated_at: string | null;
}

function cloneDefaults(): PlatformSettingsMap {
  return JSON.parse(JSON.stringify(DEFAULT_PLATFORM_SETTINGS)) as PlatformSettingsMap;
}

function isMissingTableError(err: { code?: string; message?: string } | null | undefined): boolean {
  if (!err) return false;
  if (err.code === "42P01" || err.code === "PGRST205") return true;
  const msg = (err.message ?? "").toLowerCase();
  return msg.includes("does not exist") || msg.includes("could not find the table");
}

function resolveLocalDataDir(cfg: NodeApiConfig): string {
  const candidate = path.resolve(cfg.webDir, "..", "..", "data", "settings");
  try {
    fs.mkdirSync(candidate, { recursive: true });
    return candidate;
  } catch {
    const fallback = path.resolve(process.cwd(), ".cropdoctor-settings");
    fs.mkdirSync(fallback, { recursive: true });
    return fallback;
  }
}

export class SettingsRepository {
  constructor(private readonly cfg: NodeApiConfig) {}

  private readLocalState(): {
    settings: PlatformSettingsMap;
    history: SettingsHistoryItem[];
    last_updated_at: string | null;
  } {
    const dir = resolveLocalDataDir(this.cfg);
    const settingsPath = path.join(dir, "platform-settings.json");
    const historyPath = path.join(dir, "platform-settings-history.json");
    const settings = cloneDefaults();
    let lastUpdatedAt: string | null = null;

    if (fs.existsSync(settingsPath)) {
      try {
        const parsed = JSON.parse(fs.readFileSync(settingsPath, "utf8")) as {
          settings?: Partial<Record<SettingsCategory, Record<string, unknown>>>;
          last_updated_at?: string;
        };
        for (const cat of SETTINGS_CATEGORIES) {
          if (parsed.settings?.[cat]) {
            const schema = SETTINGS_CATEGORY_SCHEMAS[cat];
            const validated = schema.safeParse({
              ...settings[cat],
              ...parsed.settings[cat],
            });
            if (validated.success) {
              (settings as Record<string, unknown>)[cat] = validated.data;
            }
          }
        }
        lastUpdatedAt = parsed.last_updated_at ?? null;
      } catch {
        // Ignore corrupt local file and use defaults
      }
    }

    let history: SettingsHistoryItem[] = [];
    if (fs.existsSync(historyPath)) {
      try {
        const parsedHist = JSON.parse(fs.readFileSync(historyPath, "utf8"));
        if (Array.isArray(parsedHist)) history = parsedHist as SettingsHistoryItem[];
      } catch {
        history = [];
      }
    }

    return { settings, history, last_updated_at: lastUpdatedAt };
  }

  private writeLocalSettings(settings: PlatformSettingsMap, lastUpdatedAt: string): void {
    const dir = resolveLocalDataDir(this.cfg);
    const settingsPath = path.join(dir, "platform-settings.json");
    const tmpPath = `${settingsPath}.tmp-${Date.now()}`;
    fs.writeFileSync(tmpPath, JSON.stringify({ settings, last_updated_at: lastUpdatedAt }, null, 2), "utf8");
    fs.renameSync(tmpPath, settingsPath);
  }

  private appendLocalHistory(entries: SettingsHistoryItem[]): void {
    if (entries.length === 0) return;
    const dir = resolveLocalDataDir(this.cfg);
    const historyPath = path.join(dir, "platform-settings-history.json");
    const { history } = this.readLocalState();
    const next = [...entries, ...history].slice(0, 500);
    const tmpPath = `${historyPath}.tmp-${Date.now()}`;
    fs.writeFileSync(tmpPath, JSON.stringify(next, null, 2), "utf8");
    fs.renameSync(tmpPath, historyPath);
  }

  async loadAll(accessToken?: string): Promise<SettingsSnapshot> {
    if (accessToken && this.cfg.supabaseUrl && this.cfg.supabaseAnonKey) {
      try {
        const sb = createUserSupabaseClient(this.cfg, accessToken);
        const { data, error } = await sb
          .from("platform_settings")
          .select("category, key, value, updated_at")
          .limit(500);
        if (!error && Array.isArray(data)) {
          const settings = cloneDefaults();
          let lastUpdatedAt: string | null = null;
          for (const row of data as Array<{ category: string; key: string; value: unknown; updated_at: string }>) {
            if ((SETTINGS_CATEGORIES as string[]).includes(row.category)) {
              const cat = row.category as SettingsCategory;
              const currentCat = settings[cat] as Record<string, unknown>;
              if (row.key in currentCat) {
                currentCat[row.key] = row.value;
              }
              if (!lastUpdatedAt || row.updated_at > lastUpdatedAt) {
                lastUpdatedAt = row.updated_at;
              }
            }
          }
          // Validate each category against schema
          for (const cat of SETTINGS_CATEGORIES) {
            const validated = SETTINGS_CATEGORY_SCHEMAS[cat].safeParse(settings[cat]);
            if (validated.success) {
              (settings as Record<string, unknown>)[cat] = validated.data;
            }
          }
          return {
            settings,
            defaults: cloneDefaults(),
            storage_backend: "supabase",
            last_updated_at: lastUpdatedAt,
          };
        }
        if (error && !isMissingTableError(error)) {
          // Fall through only on missing table or test offline; still check local fallback
        }
      } catch {
        // Fallback to local store
      }
    }

    const local = this.readLocalState();
    return {
      settings: local.settings,
      defaults: cloneDefaults(),
      storage_backend: "local_fallback",
      last_updated_at: local.last_updated_at,
    };
  }

  async updateCategory<K extends SettingsCategory>(
    accessToken: string,
    adminId: string,
    adminEmail: string | null,
    category: K,
    payload: Record<string, unknown>,
  ): Promise<{
    category: K;
    values: PlatformSettingsMap[K];
    storage_backend: "supabase" | "local_fallback";
    updated_at: string;
  }> {
    const schema = SETTINGS_CATEGORY_SCHEMAS[category];
    const currentSnapshot = await this.loadAll(accessToken);
    const prevCategoryValues = currentSnapshot.settings[category] as Record<string, unknown>;
    const merged = { ...prevCategoryValues, ...payload };

    const parsed = schema.safeParse(merged);
    if (!parsed.success) {
      throw new ValidationError("Invalid settings configuration.", parsed.error.flatten());
    }
    const nextValues = parsed.data as Record<string, unknown>;
    const now = new Date().toISOString();

    const changedKeys = Object.keys(nextValues).filter(
      (k) => JSON.stringify(prevCategoryValues[k]) !== JSON.stringify(nextValues[k]),
    );

    const historyEntries: SettingsHistoryItem[] = changedKeys.map((k, idx) => ({
      id: `${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 8)}`,
      category,
      key: k,
      previous_value: prevCategoryValues[k] ?? null,
      new_value: nextValues[k] ?? null,
      admin_id: adminId,
      admin_email: adminEmail,
      action: "update",
      result: "success",
      created_at: now,
    }));

    if (currentSnapshot.storage_backend === "supabase" && this.cfg.supabaseUrl && this.cfg.supabaseAnonKey) {
      const sb = createUserSupabaseClient(this.cfg, accessToken);
      const rows = Object.entries(nextValues).map(([key, value]) => ({
        category,
        key,
        value,
        updated_by: adminId,
        updated_at: now,
      }));
      const { error } = await sb.from("platform_settings").upsert(rows, { onConflict: "category,key" });
      if (!error) {
        if (historyEntries.length > 0) {
          await sb.from("platform_settings_history").insert(
            historyEntries.map((h) => ({
              category: h.category,
              key: h.key,
              previous_value: h.previous_value,
              new_value: h.new_value,
              admin_id: h.admin_id,
              admin_email: h.admin_email,
              action: h.action,
              result: h.result,
            })),
          );
        }
        return {
          category,
          values: parsed.data as PlatformSettingsMap[K],
          storage_backend: "supabase",
          updated_at: now,
        };
      }
    }

    const nextAll = {
      ...currentSnapshot.settings,
      [category]: parsed.data,
    } as PlatformSettingsMap;
    this.writeLocalSettings(nextAll, now);
    this.appendLocalHistory(historyEntries);

    return {
      category,
      values: parsed.data as PlatformSettingsMap[K],
      storage_backend: "local_fallback",
      updated_at: now,
    };
  }

  async resetCategory<K extends SettingsCategory>(
    accessToken: string,
    adminId: string,
    adminEmail: string | null,
    category: K,
  ): Promise<{
    category: K;
    values: PlatformSettingsMap[K];
    storage_backend: "supabase" | "local_fallback";
    updated_at: string;
  }> {
    const defaults = cloneDefaults()[category];
    const current = await this.loadAll(accessToken);
    const prevValues = current.settings[category] as Record<string, unknown>;
    const now = new Date().toISOString();

    const histEntry: SettingsHistoryItem = {
      id: `${Date.now()}-reset-${Math.random().toString(36).slice(2, 8)}`,
      category,
      key: "*",
      previous_value: prevValues,
      new_value: defaults,
      admin_id: adminId,
      admin_email: adminEmail,
      action: "reset_category",
      result: "success",
      created_at: now,
    };

    if (current.storage_backend === "supabase" && this.cfg.supabaseUrl && this.cfg.supabaseAnonKey) {
      const sb = createUserSupabaseClient(this.cfg, accessToken);
      const rows = Object.entries(defaults as Record<string, unknown>).map(([key, value]) => ({
        category,
        key,
        value,
        updated_by: adminId,
        updated_at: now,
      }));
      const { error } = await sb.from("platform_settings").upsert(rows, { onConflict: "category,key" });
      if (!error) {
        await sb.from("platform_settings_history").insert({
          category: histEntry.category,
          key: histEntry.key,
          previous_value: histEntry.previous_value,
          new_value: histEntry.new_value,
          admin_id: histEntry.admin_id,
          admin_email: histEntry.admin_email,
          action: histEntry.action,
          result: histEntry.result,
        });
        return {
          category,
          values: defaults,
          storage_backend: "supabase",
          updated_at: now,
        };
      }
    }

    const nextAll = { ...current.settings, [category]: defaults } as PlatformSettingsMap;
    this.writeLocalSettings(nextAll, now);
    this.appendLocalHistory([histEntry]);

    return {
      category,
      values: defaults,
      storage_backend: "local_fallback",
      updated_at: now,
    };
  }

  async listHistory(
    accessToken: string,
    filters: { category?: string; action?: string; q?: string; limit?: number },
  ): Promise<{ items: SettingsHistoryItem[]; storage_backend: "supabase" | "local_fallback" }> {
    const limit = Math.min(200, Math.max(1, filters.limit ?? 50));
    if (this.cfg.supabaseUrl && this.cfg.supabaseAnonKey) {
      try {
        const sb = createUserSupabaseClient(this.cfg, accessToken);
        let q = sb
          .from("platform_settings_history")
          .select("id, category, key, previous_value, new_value, admin_id, admin_email, action, result, created_at")
          .order("created_at", { ascending: false })
          .limit(limit);
        if (filters.category) q = q.eq("category", filters.category);
        if (filters.action) q = q.eq("action", filters.action);
        const { data, error } = await q;
        if (!error && Array.isArray(data)) {
          let items = data as SettingsHistoryItem[];
          if (filters.q?.trim()) {
            const needle = filters.q.trim().toLowerCase();
            items = items.filter(
              (i) =>
                i.key.toLowerCase().includes(needle) ||
                i.category.toLowerCase().includes(needle) ||
                (i.admin_email ?? "").toLowerCase().includes(needle),
            );
          }
          return { items, storage_backend: "supabase" };
        }
      } catch {
        // Fallback below
      }
    }

    const { history } = this.readLocalState();
    let items = history;
    if (filters.category) items = items.filter((i) => i.category === filters.category);
    if (filters.action) items = items.filter((i) => i.action === filters.action);
    if (filters.q?.trim()) {
      const needle = filters.q.trim().toLowerCase();
      items = items.filter(
        (i) =>
          i.key.toLowerCase().includes(needle) ||
          i.category.toLowerCase().includes(needle) ||
          (i.admin_email ?? "").toLowerCase().includes(needle),
      );
    }
    return { items: items.slice(0, limit), storage_backend: "local_fallback" };
  }
}
