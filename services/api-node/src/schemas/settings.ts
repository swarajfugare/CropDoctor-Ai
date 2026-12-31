import { z } from "zod";

const UNSAFE_HTML_PATTERN = /<script|<iframe|javascript:|onerror=|onload=/i;

function safeString(maxLen = 300, minLen = 0) {
  let base = z.string().trim().max(maxLen);
  if (minLen > 0) base = base.min(minLen);
  return base.refine((v) => !UNSAFE_HTML_PATTERN.test(v), {
    message: "Unsafe HTML or script content is not allowed.",
  });
}

function safeOptionalUrl(maxLen = 500) {
  return z
    .string()
    .trim()
    .max(maxLen)
    .refine(
      (v) => v === "" || /^https:\/\/[^\s]+$/i.test(v),
      { message: "URL must be empty or start with https://" },
    );
}

const langEnum = z.enum(["mr", "hi", "en"]);

export const SETTINGS_CATEGORY_SCHEMAS = {
  general: z.object({
    platform_name: safeString(120, 2),
    platform_description: safeString(400),
    support_email: z.string().trim().email().or(z.literal("")),
    support_phone: safeString(40),
    default_language: langEnum,
    default_timezone: safeString(80, 2),
    date_format: z.enum(["DD/MM/YYYY", "YYYY-MM-DD", "MM/DD/YYYY"]),
    time_format: z.enum(["12h", "24h"]),
    maintenance_mode: z.boolean(),
    public_registration_enabled: z.boolean(),
    default_user_status: z.enum(["active", "pending_review"]),
    platform_announcement_banner: safeString(300),
  }),
  website: z.object({
    website_title: safeString(120, 2),
    website_description: safeString(400),
    contact_email: z.string().trim().email().or(z.literal("")),
    contact_phone: safeString(40),
    footer_text: safeString(240),
    seo_title: safeString(140),
    seo_description: safeString(320),
    default_language: langEnum,
    available_languages: z.array(langEnum).min(1),
    show_knowledge_library: z.boolean(),
    show_announcements: z.boolean(),
    website_maintenance_mode: z.boolean(),
    show_apk_download: z.boolean(),
    youtube_url: safeOptionalUrl(),
    instagram_url: safeOptionalUrl(),
    github_url: safeOptionalUrl(),
  }),
  android: z.object({
    app_display_name: safeString(80, 2),
    min_supported_version: safeString(30, 1),
    latest_release_version: safeString(30, 1),
    latest_version_code: z.coerce.number().int().min(1).max(999999),
    force_update_enabled: z.boolean(),
    optional_update_prompt: z.boolean(),
    maintenance_notice: safeString(300),
    default_app_language: langEnum,
    available_languages: z.array(langEnum).min(1),
    announcements_enabled: z.boolean(),
    notifications_enabled: z.boolean(),
    ai_scanner_enabled: z.boolean(),
    offline_sync_enabled: z.boolean(),
  }),
  farmers: z.object({
    allow_new_registration: z.boolean(),
    allow_profile_editing: z.boolean(),
    require_mobile_on_signup: z.boolean(),
    default_app_language: langEnum,
    account_activation_policy: z.enum(["instant", "admin_review"]),
    account_suspension_policy: z.enum(["admin_only", "auto_abuse_flag"]),
    allow_deletion_request: z.boolean(),
    profile_completion_reminder: z.boolean(),
    max_farms_per_farmer: z.coerce.number().int().min(1).max(100),
    max_scans_per_day: z.coerce.number().int().min(1).max(500),
    support_note: safeString(300),
  }),
  security: z.object({
    session_timeout_minutes: z.coerce.number().int().min(15).max(43200),
    login_rate_limit_per_min: z.coerce.number().int().min(3).max(120),
    min_password_length: z.coerce.number().int().min(8).max(64),
    require_strong_password: z.boolean(),
    monitor_login_failures: z.boolean(),
    api_rate_limit_per_min: z.coerce.number().int().min(20).max(600),
    suspicious_activity_alerts: z.boolean(),
  }),
  notifications: z.object({
    announcements_enabled: z.boolean(),
    push_notifications_enabled: z.boolean(),
    default_language: z.enum(["mr", "hi", "en", "all"]),
    maintenance_notifications: z.boolean(),
    new_announcement_push: z.boolean(),
    admin_alerts: z.boolean(),
    farmer_activity_alerts: z.boolean(),
    ai_failure_alerts: z.boolean(),
    email_notifications_enabled: z.boolean(),
    retry_attempts: z.coerce.number().int().min(0).max(5),
  }),
  ai: z.object({
    ai_scanning_enabled: z.boolean(),
    supported_crops: safeString(500),
    min_confidence_threshold: z.coerce.number().min(0.3).max(0.95),
    low_confidence_warning_enabled: z.boolean(),
    unknown_result_abstention: z.boolean(),
    max_image_upload_mb: z.coerce.number().int().min(1).max(20),
    image_compression_quality: z.coerce.number().int().min(50).max(95),
    allowed_image_formats: safeString(120),
    request_timeout_ms: z.coerce.number().int().min(3000).max(60000),
    request_retries: z.coerce.number().int().min(0).max(3),
  }),
  content: z.object({
    enable_public_announcements: z.boolean(),
    enable_announcement_publishing: z.boolean(),
    default_announcement_language: langEnum,
    enable_public_blogs: z.boolean(),
    enable_disease_library: z.boolean(),
    enable_advisory_publishing: z.boolean(),
    require_advisory_review: z.boolean(),
    default_publishing_status: z.enum(["draft", "published"]),
  }),
  localization: z.object({
    english_enabled: z.boolean(),
    hindi_enabled: z.boolean(),
    marathi_enabled: z.boolean(),
    default_language: langEnum,
    fallback_language: langEnum,
    language_order: safeString(60),
  }),
  email: z.object({
    sender_name: safeString(100, 2),
    support_contact_email: z.string().trim().email().or(z.literal("")),
    admin_alert_emails: safeString(300),
    enable_contact_auto_ack: z.boolean(),
  }),
  analytics: z.object({
    default_date_range_days: z.coerce.number().int().refine((n) => [7, 14, 30, 90].includes(n)),
    default_chart_interval: z.enum(["day", "week", "month"]),
    dashboard_refresh_seconds: z.coerce.number().int().refine((n) => [0, 60, 120, 300].includes(n)),
    analytics_date_format: z.enum(["YYYY-MM-DD", "DD/MM/YYYY"]),
    show_scan_chart: z.boolean(),
    show_farmer_chart: z.boolean(),
    show_confidence_chart: z.boolean(),
    csv_export_enabled: z.boolean(),
  }),
  maintenance: z.object({
    maintenance_mode: z.boolean(),
    maintenance_message: safeString(400),
    maintenance_start_at: safeString(60),
    maintenance_end_at: safeString(60),
    website_maintenance_notice: safeString(300),
    android_maintenance_notice: safeString(300),
    api_maintenance_mode: z.boolean(),
    pause_non_critical_jobs: z.boolean(),
  }),
  integrations: z.object({
    weather_provider_enabled: z.boolean(),
    fcm_push_enabled: z.boolean(),
    gemini_ai_enabled: z.boolean(),
    android_app_links_enabled: z.boolean(),
  }),
} as const;

export type SettingsCategory = keyof typeof SETTINGS_CATEGORY_SCHEMAS;

export type PlatformSettingsMap = {
  [K in SettingsCategory]: z.infer<(typeof SETTINGS_CATEGORY_SCHEMAS)[K]>;
};

export const SETTINGS_CATEGORIES = Object.keys(SETTINGS_CATEGORY_SCHEMAS) as SettingsCategory[];

export const DEFAULT_PLATFORM_SETTINGS: PlatformSettingsMap = {
  general: {
    platform_name: "CropDoctor AI",
    platform_description: "Digital Farm Health Record and honest AI crop screening platform.",
    support_email: "update@refixer.in",
    support_phone: "",
    default_language: "mr",
    default_timezone: "Asia/Kolkata",
    date_format: "DD/MM/YYYY",
    time_format: "12h",
    maintenance_mode: false,
    public_registration_enabled: true,
    default_user_status: "active",
    platform_announcement_banner: "",
  },
  website: {
    website_title: "CropDoctor AI — Digital Farm Health Record",
    website_description: "Multilingual crop health records, disease library, and AI leaf screening for Indian farmers.",
    contact_email: "update@refixer.in",
    contact_phone: "",
    footer_text: "CropDoctor AI — Honest Crop Screening & Digital Farm Health Records.",
    seo_title: "CropDoctor AI — Crop Disease Screening & Farm Records",
    seo_description: "Track farms, plots, crops, and leaf scans in Marathi, Hindi, and English.",
    default_language: "mr",
    available_languages: ["mr", "hi", "en"],
    show_knowledge_library: true,
    show_announcements: true,
    website_maintenance_mode: false,
    show_apk_download: true,
    youtube_url: "",
    instagram_url: "",
    github_url: "",
  },
  android: {
    app_display_name: "CropDoctor AI",
    min_supported_version: "0.9.0-rc1",
    latest_release_version: "0.9.0-rc1",
    latest_version_code: 1,
    force_update_enabled: false,
    optional_update_prompt: true,
    maintenance_notice: "",
    default_app_language: "mr",
    available_languages: ["mr", "hi", "en"],
    announcements_enabled: true,
    notifications_enabled: true,
    ai_scanner_enabled: true,
    offline_sync_enabled: true,
  },
  farmers: {
    allow_new_registration: true,
    allow_profile_editing: true,
    require_mobile_on_signup: true,
    default_app_language: "mr",
    account_activation_policy: "instant",
    account_suspension_policy: "admin_only",
    allow_deletion_request: true,
    profile_completion_reminder: true,
    max_farms_per_farmer: 25,
    max_scans_per_day: 60,
    support_note: "Contact support@farmer.refixer.in for farm account assistance.",
  },
  security: {
    session_timeout_minutes: 1440,
    login_rate_limit_per_min: 20,
    min_password_length: 8,
    require_strong_password: false,
    monitor_login_failures: true,
    api_rate_limit_per_min: 120,
    suspicious_activity_alerts: true,
  },
  notifications: {
    announcements_enabled: true,
    push_notifications_enabled: true,
    default_language: "mr",
    maintenance_notifications: true,
    new_announcement_push: false,
    admin_alerts: true,
    farmer_activity_alerts: false,
    ai_failure_alerts: true,
    email_notifications_enabled: true,
    retry_attempts: 2,
  },
  ai: {
    ai_scanning_enabled: true,
    supported_crops: "Tomato, Cotton, Soybean, Onion, Grape, Wheat, Rice, Sugarcane, Chilli, Banana",
    min_confidence_threshold: 0.7,
    low_confidence_warning_enabled: true,
    unknown_result_abstention: true,
    max_image_upload_mb: 5,
    image_compression_quality: 82,
    allowed_image_formats: "image/jpeg, image/png, image/webp",
    request_timeout_ms: 15000,
    request_retries: 1,
  },
  content: {
    enable_public_announcements: true,
    enable_announcement_publishing: true,
    default_announcement_language: "mr",
    enable_public_blogs: true,
    enable_disease_library: true,
    enable_advisory_publishing: true,
    require_advisory_review: true,
    default_publishing_status: "published",
  },
  localization: {
    english_enabled: true,
    hindi_enabled: true,
    marathi_enabled: true,
    default_language: "mr",
    fallback_language: "en",
    language_order: "mr, hi, en",
  },
  email: {
    sender_name: "CropDoctor AI Support",
    support_contact_email: "update@refixer.in",
    admin_alert_emails: "",
    enable_contact_auto_ack: false,
  },
  analytics: {
    default_date_range_days: 14,
    default_chart_interval: "day",
    dashboard_refresh_seconds: 120,
    analytics_date_format: "YYYY-MM-DD",
    show_scan_chart: true,
    show_farmer_chart: true,
    show_confidence_chart: true,
    csv_export_enabled: true,
  },
  maintenance: {
    maintenance_mode: false,
    maintenance_message: "Scheduled maintenance is in progress. Please try again shortly.",
    maintenance_start_at: "",
    maintenance_end_at: "",
    website_maintenance_notice: "",
    android_maintenance_notice: "",
    api_maintenance_mode: false,
    pause_non_critical_jobs: false,
  },
  integrations: {
    weather_provider_enabled: true,
    fcm_push_enabled: true,
    gemini_ai_enabled: true,
    android_app_links_enabled: true,
  },
};

export function isSettingsCategory(val: string): val is SettingsCategory {
  return (SETTINGS_CATEGORIES as string[]).includes(val);
}
