import { SupabaseClient } from "@supabase/supabase-js";
import { NodeApiConfig } from "../config/env.js";
import { AppError } from "../utils/errors.js";
import { createServiceStorageClient, createUserSupabaseClient } from "./supabaseClient.js";

export type NotificationCategory = "advisories" | "scan_updates" | "weather_alerts" | "announcements";
export type NotificationTargetType = "all" | "language" | "district" | "crop" | "user_ids";

export interface DeviceRegistrationRecord {
  id: string;
  user_id: string;
  device_token: string;
  platform: string;
  app_version: string | null;
  language: string;
  is_active: boolean;
  last_seen_at: string;
  created_at: string;
  updated_at: string;
}

export interface NotificationPreferencesRecord {
  user_id: string;
  advisories_enabled: boolean;
  scan_updates_enabled: boolean;
  weather_alerts_enabled: boolean;
  announcements_enabled: boolean;
  updated_at: string;
}

export interface AdminNotificationRecord {
  id: string;
  title: string;
  body: string;
  category: NotificationCategory;
  language: string;
  target_type: NotificationTargetType;
  target_payload: Record<string, unknown>;
  deep_link: string;
  sent_by: string | null;
  status: "pending" | "sent" | "partial" | "failed";
  recipient_count: number;
  delivered_count: number;
  failed_count: number;
  error_summary: string | null;
  created_at: string;
  sent_at: string | null;
}

export interface NotificationStatusSummary {
  active_devices_count: number;
  total_notifications_sent: number;
  total_deliveries: number;
  failed_deliveries: number;
}

export interface TargetDeviceRow {
  id: string;
  user_id: string;
  device_token: string;
  language: string;
}

export interface NotificationRepository {
  upsertDeviceToken(
    userId: string,
    accessToken: string,
    input: { device_token: string; platform: string; app_version?: string | null; language: string },
  ): Promise<DeviceRegistrationRecord>;
  deactivateDeviceToken(userId: string, accessToken: string, deviceToken: string): Promise<void>;
  getPreferences(userId: string, accessToken: string): Promise<NotificationPreferencesRecord>;
  updatePreferences(
    userId: string,
    accessToken: string,
    patch: Partial<
      Pick<
        NotificationPreferencesRecord,
        "advisories_enabled" | "scan_updates_enabled" | "weather_alerts_enabled" | "announcements_enabled"
      >
    >,
  ): Promise<NotificationPreferencesRecord>;
  getStatusSummary(accessToken: string): Promise<NotificationStatusSummary>;
  listAdminNotifications(
    accessToken: string,
    limit: number,
    offset: number,
  ): Promise<{ items: AdminNotificationRecord[]; total: number }>;
  resolveTargetDevices(
    accessToken: string,
    input: {
      target_type: NotificationTargetType;
      target_payload: Record<string, unknown>;
      category: NotificationCategory;
    },
  ): Promise<TargetDeviceRow[]>;
  createNotificationRecord(
    accessToken: string,
    input: {
      title: string;
      body: string;
      category: NotificationCategory;
      language: string;
      target_type: NotificationTargetType;
      target_payload: Record<string, unknown>;
      deep_link: string;
      sent_by: string;
      recipient_count: number;
    },
  ): Promise<AdminNotificationRecord>;
  finalizeNotificationRecord(
    accessToken: string,
    notificationId: string,
    patch: {
      status: "sent" | "partial" | "failed";
      delivered_count: number;
      failed_count: number;
      error_summary: string | null;
      sent_at: string;
    },
  ): Promise<AdminNotificationRecord>;
  insertDeliveries(
    accessToken: string,
    rows: Array<{
      notification_id: string;
      user_id: string;
      device_registration_id: string | null;
      status: "delivered" | "failed" | "skipped";
      provider_message_id: string | null;
      error_message: string | null;
      sent_at: string | null;
    }>,
  ): Promise<void>;
  markDeviceTokenInactiveById(accessToken: string, deviceRegistrationId: string): Promise<void>;
  insertAuditLog(
    accessToken: string,
    input: {
      actor_id: string;
      action: string;
      target_type: string;
      target_id: string;
      metadata: Record<string, unknown>;
    },
  ): Promise<void>;
}

const PREF_COL_BY_CATEGORY: Record<NotificationCategory, keyof NotificationPreferencesRecord> = {
  advisories: "advisories_enabled",
  scan_updates: "scan_updates_enabled",
  weather_alerts: "weather_alerts_enabled",
  announcements: "announcements_enabled",
};

export class SupabaseNotificationRepository implements NotificationRepository {
  constructor(private readonly cfg: NodeApiConfig) {}

  private adminClient(accessToken: string): SupabaseClient {
    if (this.cfg.supabaseServiceRoleKey) {
      return createServiceStorageClient(this.cfg);
    }
    return createUserSupabaseClient(this.cfg, accessToken);
  }

  async upsertDeviceToken(
    userId: string,
    accessToken: string,
    input: { device_token: string; platform: string; app_version?: string | null; language: string },
  ): Promise<DeviceRegistrationRecord> {
    const sb = createUserSupabaseClient(this.cfg, accessToken);
    const now = new Date().toISOString();
    const { data, error } = await sb
      .from("device_registrations")
      .upsert(
        {
          user_id: userId,
          device_token: input.device_token,
          platform: input.platform,
          app_version: input.app_version ?? null,
          language: input.language,
          is_active: true,
          last_seen_at: now,
          updated_at: now,
        },
        { onConflict: "user_id,device_token" },
      )
      .select("*")
      .single();
    if (error || !data) {
      throw new AppError(500, "DATABASE_ERROR", `Failed to register device token (${error?.code ?? "unknown"})`);
    }
    return data as DeviceRegistrationRecord;
  }

  async deactivateDeviceToken(userId: string, accessToken: string, deviceToken: string): Promise<void> {
    const sb = createUserSupabaseClient(this.cfg, accessToken);
    const { error } = await sb
      .from("device_registrations")
      .update({ is_active: false, updated_at: new Date().toISOString() })
      .eq("user_id", userId)
      .eq("device_token", deviceToken);
    if (error) {
      throw new AppError(500, "DATABASE_ERROR", `Failed to deactivate device token (${error.code ?? "unknown"})`);
    }
  }

  async getPreferences(userId: string, accessToken: string): Promise<NotificationPreferencesRecord> {
    const sb = createUserSupabaseClient(this.cfg, accessToken);
    const { data, error } = await sb
      .from("notification_preferences")
      .select("*")
      .eq("user_id", userId)
      .maybeSingle();
    if (error) {
      throw new AppError(500, "DATABASE_ERROR", `Failed to fetch notification preferences (${error.code ?? "unknown"})`);
    }
    if (data) return data as NotificationPreferencesRecord;
    return {
      user_id: userId,
      advisories_enabled: true,
      scan_updates_enabled: true,
      weather_alerts_enabled: true,
      announcements_enabled: true,
      updated_at: new Date().toISOString(),
    };
  }

  async updatePreferences(
    userId: string,
    accessToken: string,
    patch: Partial<
      Pick<
        NotificationPreferencesRecord,
        "advisories_enabled" | "scan_updates_enabled" | "weather_alerts_enabled" | "announcements_enabled"
      >
    >,
  ): Promise<NotificationPreferencesRecord> {
    const current = await this.getPreferences(userId, accessToken);
    const sb = createUserSupabaseClient(this.cfg, accessToken);
    const { data, error } = await sb
      .from("notification_preferences")
      .upsert(
        {
          user_id: userId,
          advisories_enabled: patch.advisories_enabled ?? current.advisories_enabled,
          scan_updates_enabled: patch.scan_updates_enabled ?? current.scan_updates_enabled,
          weather_alerts_enabled: patch.weather_alerts_enabled ?? current.weather_alerts_enabled,
          announcements_enabled: patch.announcements_enabled ?? current.announcements_enabled,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "user_id" },
      )
      .select("*")
      .single();
    if (error || !data) {
      throw new AppError(500, "DATABASE_ERROR", `Failed to update notification preferences (${error?.code ?? "unknown"})`);
    }
    return data as NotificationPreferencesRecord;
  }

  async getStatusSummary(accessToken: string): Promise<NotificationStatusSummary> {
    const sb = this.adminClient(accessToken);
    const [devRes, notifRes, delivRes, failRes] = await Promise.all([
      sb.from("device_registrations").select("id", { count: "exact", head: true }).eq("is_active", true),
      sb.from("notifications").select("id", { count: "exact", head: true }),
      sb.from("notification_deliveries").select("id", { count: "exact", head: true }).eq("status", "delivered"),
      sb.from("notification_deliveries").select("id", { count: "exact", head: true }).eq("status", "failed"),
    ]);
    return {
      active_devices_count: devRes.count ?? 0,
      total_notifications_sent: notifRes.count ?? 0,
      total_deliveries: delivRes.count ?? 0,
      failed_deliveries: failRes.count ?? 0,
    };
  }

  async listAdminNotifications(
    accessToken: string,
    limit: number,
    offset: number,
  ): Promise<{ items: AdminNotificationRecord[]; total: number }> {
    const sb = this.adminClient(accessToken);
    const { data, count, error } = await sb
      .from("notifications")
      .select("*", { count: "exact" })
      .order("created_at", { ascending: false })
      .range(offset, offset + limit - 1);
    if (error) {
      throw new AppError(500, "DATABASE_ERROR", `Failed to list notifications (${error.code ?? "unknown"})`);
    }
    return {
      items: (data ?? []) as AdminNotificationRecord[],
      total: count ?? data?.length ?? 0,
    };
  }

  async resolveTargetDevices(
    accessToken: string,
    input: {
      target_type: NotificationTargetType;
      target_payload: Record<string, unknown>;
      category: NotificationCategory;
    },
  ): Promise<TargetDeviceRow[]> {
    const sb = this.adminClient(accessToken);
    let q = sb
      .from("device_registrations")
      .select("id, user_id, device_token, language")
      .eq("is_active", true)
      .limit(5000);

    if (input.target_type === "language" && typeof input.target_payload.language === "string") {
      q = q.eq("language", input.target_payload.language);
    } else if (
      input.target_type === "user_ids" &&
      Array.isArray(input.target_payload.user_ids) &&
      input.target_payload.user_ids.length > 0
    ) {
      q = q.in("user_id", input.target_payload.user_ids.map(String));
    } else if (input.target_type === "district" && typeof input.target_payload.district === "string") {
      const { data: farms } = await sb
        .from("farms")
        .select("owner_id")
        .ilike("district", `%${input.target_payload.district.trim()}%`)
        .eq("is_deleted", false)
        .limit(5000);
      const ownerIds = [...new Set(((farms ?? []) as Array<{ owner_id: string }>).map((f) => f.owner_id))];
      if (ownerIds.length === 0) return [];
      q = q.in("user_id", ownerIds);
    } else if (input.target_type === "crop" && typeof input.target_payload.crop_name === "string") {
      const { data: crops } = await sb
        .from("crops")
        .select("owner_id")
        .ilike("crop_name", `%${input.target_payload.crop_name.trim()}%`)
        .eq("is_deleted", false)
        .limit(5000);
      const ownerIds = [...new Set(((crops ?? []) as Array<{ owner_id: string }>).map((c) => c.owner_id))];
      if (ownerIds.length === 0) return [];
      q = q.in("user_id", ownerIds);
    }

    const { data: devices, error } = await q;
    if (error) {
      throw new AppError(500, "DATABASE_ERROR", `Failed to resolve target devices (${error.code ?? "unknown"})`);
    }
    const devRows = (devices ?? []) as TargetDeviceRow[];
    if (devRows.length === 0) return [];

    const userIds = [...new Set(devRows.map((d) => d.user_id))];
    const { data: prefs } = await sb
      .from("notification_preferences")
      .select("*")
      .in("user_id", userIds)
      .limit(5000);
    const prefCol = PREF_COL_BY_CATEGORY[input.category];
    const optedOutUsers = new Set(
      ((prefs ?? []) as NotificationPreferencesRecord[])
        .filter((p) => p[prefCol] === false)
        .map((p) => p.user_id),
    );
    return devRows.filter((d) => !optedOutUsers.has(d.user_id));
  }

  async createNotificationRecord(
    accessToken: string,
    input: {
      title: string;
      body: string;
      category: NotificationCategory;
      language: string;
      target_type: NotificationTargetType;
      target_payload: Record<string, unknown>;
      deep_link: string;
      sent_by: string;
      recipient_count: number;
    },
  ): Promise<AdminNotificationRecord> {
    const sb = this.adminClient(accessToken);
    const { data, error } = await sb
      .from("notifications")
      .insert({ ...input, status: "pending" })
      .select("*")
      .single();
    if (error || !data) {
      throw new AppError(500, "DATABASE_ERROR", `Failed to create notification record (${error?.code ?? "unknown"})`);
    }
    return data as AdminNotificationRecord;
  }

  async finalizeNotificationRecord(
    accessToken: string,
    notificationId: string,
    patch: {
      status: "sent" | "partial" | "failed";
      delivered_count: number;
      failed_count: number;
      error_summary: string | null;
      sent_at: string;
    },
  ): Promise<AdminNotificationRecord> {
    const sb = this.adminClient(accessToken);
    const { data, error } = await sb
      .from("notifications")
      .update(patch)
      .eq("id", notificationId)
      .select("*")
      .single();
    if (error || !data) {
      throw new AppError(500, "DATABASE_ERROR", `Failed to finalize notification record (${error?.code ?? "unknown"})`);
    }
    return data as AdminNotificationRecord;
  }

  async insertDeliveries(
    accessToken: string,
    rows: Array<{
      notification_id: string;
      user_id: string;
      device_registration_id: string | null;
      status: "delivered" | "failed" | "skipped";
      provider_message_id: string | null;
      error_message: string | null;
      sent_at: string | null;
    }>,
  ): Promise<void> {
    if (rows.length === 0) return;
    const sb = this.adminClient(accessToken);
    await sb.from("notification_deliveries").insert(rows);
  }

  async markDeviceTokenInactiveById(accessToken: string, deviceRegistrationId: string): Promise<void> {
    const sb = this.adminClient(accessToken);
    await sb
      .from("device_registrations")
      .update({ is_active: false, updated_at: new Date().toISOString() })
      .eq("id", deviceRegistrationId);
  }

  async insertAuditLog(
    accessToken: string,
    input: {
      actor_id: string;
      action: string;
      target_type: string;
      target_id: string;
      metadata: Record<string, unknown>;
    },
  ): Promise<void> {
    const sb = this.adminClient(accessToken);
    await sb.from("audit_logs").insert(input);
  }
}
