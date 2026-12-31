import { clearAdminQueryCache, invalidateAdminQueries } from "./adminQueryCache";

export class AdminApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly retryAfterSeconds: number | null = null,
  ) {
    super(message);
    this.name = "AdminApiError";
  }
}

export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8000/api/v1";
export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
export const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";

const SESSION_KEY = "cropdoctor_admin_access_token";

export interface AdminMe {
  user_id: string;
  email: string | null;
  full_name: string;
  phone?: string | null;
  preferred_language?: LanguageCode;
  district?: string | null;
  state?: string | null;
  role: string;
  is_active: boolean;
}

export interface AdminOverview {
  total_farmers: number;
  total_farms: number;
  total_plots: number;
  total_crops: number;
  total_scans: number;
  pending_scan_reviews: number;
  published_diseases: number;
  approved_advisories: number;
  ai_model_ready: boolean;
  model_version: string | null;
}

export interface AuditLogItem {
  id: string;
  admin_id: string | null;
  action: string;
  target_type: string;
  target_id: string | null;
  metadata: Record<string, unknown>;
  created_at: string;
}

export function getStoredToken(): string | null {
  if (typeof window === "undefined") return null;
  return window.sessionStorage.getItem(SESSION_KEY);
}

export function setStoredToken(token: string | null): void {
  if (typeof window === "undefined") return;
  if (token) window.sessionStorage.setItem(SESSION_KEY, token);
  else window.sessionStorage.removeItem(SESSION_KEY);
}

export async function signInAsAdmin(email: string, password: string): Promise<AdminMe> {
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
    throw new Error("Supabase client environment variables are not configured.");
  }
  let authRes: Response;
  try {
    authRes = await fetch(`${SUPABASE_URL.replace(/\/$/, "")}/auth/v1/token?grant_type=password`, {
      method: "POST",
      headers: {
        apikey: SUPABASE_ANON_KEY,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ email, password }),
    });
  } catch {
    throw new Error("Unable to reach authentication service. Check network and Supabase URL.");
  }
  if (!authRes.ok) {
    throw new Error("Invalid email or password.");
  }
  let authJson: { access_token?: string };
  try {
    authJson = (await authRes.json()) as { access_token?: string };
  } catch {
    throw new Error("Authentication service returned an invalid response.");
  }
  if (!authJson.access_token) {
    throw new Error("Authentication response missing access token.");
  }

  // Server-side authorization check: ordinary farmers and inactive admins are rejected with 403.
  let meRes: Response;
  try {
    meRes = await fetch(`${API_BASE_URL}/admin/me`, {
      headers: { Authorization: `Bearer ${authJson.access_token}` },
    });
  } catch {
    setStoredToken(null);
    throw new Error("Unable to reach the admin API server. Check API availability and CORS.");
  }
  if (!meRes.ok) {
    setStoredToken(null);
    let detail = "";
    try {
      const errJson = (await meRes.json()) as { error?: { message?: string } };
      detail = errJson?.error?.message ?? "";
    } catch {
      detail = "";
    }
    if (meRes.status === 401) {
      throw new Error(detail || "Session token rejected by backend API (401).");
    }
    if (meRes.status === 403) {
      throw new Error(detail || "Access denied. This account does not have Super Admin privileges.");
    }
    if (meRes.status === 404) {
      throw new Error("Super Admin profile not found (404).");
    }
    if (meRes.status >= 500) {
      throw new Error(
        `Admin verification service error (${meRes.status}). Check server Supabase configuration and logs.`,
      );
    }
    throw new Error(detail || `Unable to verify Super Admin authorization (${meRes.status}).`);
  }
  let meData: AdminMe;
  try {
    meData = (await meRes.json()) as AdminMe;
  } catch {
    setStoredToken(null);
    throw new Error("Received an invalid JSON response from the admin API server.");
  }
  setStoredToken(authJson.access_token);
  return meData;
}

async function adminGet<T>(path: string): Promise<T> {
  const token = getStoredToken();
  if (!token) throw new Error("UNAUTHORIZED");
  const res = await fetch(`${API_BASE_URL}${path}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (res.status === 401 || res.status === 403) {
    setStoredToken(null);
    clearAdminQueryCache();
    throw new AdminApiError("UNAUTHORIZED", res.status);
  }
  if (res.status === 429) {
    const retryAfter = Number(res.headers.get("retry-after") ?? "");
    const retrySec = Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter : null;
    throw new AdminApiError(
      retrySec
        ? `Too many requests (429). Please retry in ${retrySec}s.`
        : "Too many requests (429). Please slow down and try again.",
      429,
      retrySec,
    );
  }
  if (!res.ok) {
    throw new AdminApiError(`Request failed (${res.status})`, res.status);
  }
  return (await res.json()) as T;
}

export const fetchAdminMe = () => adminGet<AdminMe>("/admin/me");
export const fetchAdminOverview = () => adminGet<AdminOverview>("/admin/overview");
export function fetchAuditLogs(params: {
  limit?: number;
  action?: string;
  target_type?: string;
} = {}): Promise<AuditLogItem[]> {
  const qs = new URLSearchParams();
  if (params.limit !== undefined) qs.set("limit", String(params.limit));
  if (params.action?.trim()) qs.set("action", params.action.trim());
  if (params.target_type?.trim()) qs.set("target_type", params.target_type.trim());
  const query = qs.toString();
  return adminGet<AuditLogItem[]>(`/admin/audit-logs${query ? `?${query}` : ""}`);
}

// --- Phase 6.2: Read-Only Farmer & Farm Management ---

export interface AdminFarmerItem {
  id: string;
  full_name: string;
  phone: string | null;
  preferred_language: string;
  district: string | null;
  state: string | null;
  is_active: boolean;
  farm_count: number;
  scan_count: number;
  created_at: string;
}

export interface PaginatedFarmers {
  total: number;
  limit: number;
  offset: number;
  items: AdminFarmerItem[];
}

export interface AdminCropSummary {
  id: string;
  plot_id: string;
  crop_name: string;
  variety: string | null;
  sowing_date: string | null;
  current_stage: string | null;
  status: string;
}

export interface AdminPlotSummary {
  id: string;
  farm_id: string;
  name: string;
  area: number | string | null;
  area_unit: string;
  soil_type: string | null;
  irrigation_type: string | null;
  crops: AdminCropSummary[];
}

export interface AdminFarmSummary {
  id: string;
  owner_id: string;
  owner_name: string | null;
  name: string;
  village: string | null;
  district: string | null;
  state: string | null;
  approximate_location: string | null;
  area: number | string | null;
  area_unit: string;
  plot_count: number;
  crop_count: number;
  created_at: string;
}

export interface AdminFarmerDetail {
  id: string;
  full_name: string;
  phone: string | null;
  preferred_language: string;
  district: string | null;
  state: string | null;
  is_active: boolean;
  created_at: string;
  scan_count: number;
  farms: AdminFarmSummary[];
}

export interface PaginatedFarms {
  total: number;
  limit: number;
  offset: number;
  items: AdminFarmSummary[];
}

export interface AdminFarmDetail {
  id: string;
  owner_id: string;
  owner_name: string | null;
  name: string;
  village: string | null;
  district: string | null;
  state: string | null;
  approximate_location: string | null;
  area: number | string | null;
  area_unit: string;
  created_at: string;
  plots: AdminPlotSummary[];
}

export function fetchFarmers(params: {
  q?: string;
  is_active?: boolean;
  limit?: number;
  offset?: number;
} = {}): Promise<PaginatedFarmers> {
  const qs = new URLSearchParams();
  if (params.q?.trim()) qs.set("q", params.q.trim());
  if (params.is_active !== undefined) qs.set("is_active", String(params.is_active));
  if (params.limit !== undefined) qs.set("limit", String(params.limit));
  if (params.offset !== undefined) qs.set("offset", String(params.offset));
  const query = qs.toString();
  return adminGet<PaginatedFarmers>(`/admin/farmers${query ? `?${query}` : ""}`);
}

export const fetchFarmerDetail = (farmerId: string) =>
  adminGet<AdminFarmerDetail>(`/admin/farmers/${encodeURIComponent(farmerId)}`);

export function fetchAdminFarms(params: {
  q?: string;
  limit?: number;
  offset?: number;
} = {}): Promise<PaginatedFarms> {
  const qs = new URLSearchParams();
  if (params.q?.trim()) qs.set("q", params.q.trim());
  if (params.limit !== undefined) qs.set("limit", String(params.limit));
  if (params.offset !== undefined) qs.set("offset", String(params.offset));
  const query = qs.toString();
  return adminGet<PaginatedFarms>(`/admin/farms${query ? `?${query}` : ""}`);
}

export const fetchAdminFarmDetail = (farmId: string) =>
  adminGet<AdminFarmDetail>(`/admin/farms/${encodeURIComponent(farmId)}`);

// --- Phase 6.3: Scan Review Center & Disease Knowledge Management ---

export type ReviewAction =
  | "confirm_prediction"
  | "correct_classification"
  | "mark_inconclusive"
  | "flag_poor_quality"
  | "request_rescan";

export type LanguageCode = "en" | "hi" | "mr";

export interface AdminScanItem {
  id: string;
  owner_id: string;
  owner_name: string | null;
  farm_id: string;
  farm_name: string | null;
  crop_id: string | null;
  crop_name: string | null;
  predicted_issue: string;
  confidence: number | string | null;
  model_version: string;
  is_low_confidence: boolean;
  review_status: string;
  created_at: string;
}

export interface PaginatedAdminScans {
  total: number;
  limit: number;
  offset: number;
  items: AdminScanItem[];
}

export interface ScanFeedbackItem {
  id: string;
  user_id: string;
  feedback_type: string;
  comment: string | null;
  created_at: string;
}

export interface ScanReviewHistoryItem {
  id: string;
  admin_id: string | null;
  action: string;
  review_action: string | null;
  original_predicted_issue: string | null;
  reviewed_classification: string | null;
  previous_review_status: string | null;
  new_review_status: string | null;
  reviewer_notes: string | null;
  created_at: string;
}

export interface AdminScanDetail {
  id: string;
  owner_id: string;
  owner_name: string | null;
  farm_id: string;
  farm_name: string | null;
  crop_id: string | null;
  crop_name: string | null;
  image_signed_url: string | null;
  image_url_expires_in_seconds: number;
  predicted_issue: string;
  confidence: number | string | null;
  model_version: string;
  is_low_confidence: boolean;
  review_status: string;
  farmer_notes: string | null;
  admin_notes: string | null;
  inference_meta: Record<string, unknown>;
  feedback: ScanFeedbackItem[];
  review_history: ScanReviewHistoryItem[];
  created_at: string;
  updated_at: string;
}

export interface ScanReviewRequest {
  action: ReviewAction;
  reviewed_classification?: string;
  reviewer_notes?: string;
  expected_review_status?: string;
}

export interface ScanReviewResult {
  scan_id: string;
  original_predicted_issue: string;
  reviewed_classification: string | null;
  review_action: ReviewAction;
  review_status: string;
  reviewer_id: string;
  audit_log_id: string;
  reviewed_at: string;
}

export interface AdminDiseaseItem {
  id: string;
  crop_name: string;
  disease_name: string;
  symptoms: string;
  prevention: string | null;
  advisory: string | null;
  source_url: string | null;
  reviewed_by: string | null;
  reviewed_at: string | null;
  language: LanguageCode;
  is_published: boolean;
  created_at: string;
  updated_at: string;
}

export interface PaginatedDiseases {
  total: number;
  limit: number;
  offset: number;
  items: AdminDiseaseItem[];
}

export interface DiseasePayload {
  crop_name: string;
  disease_name: string;
  symptoms: string;
  prevention?: string | null;
  advisory?: string | null;
  source_url?: string | null;
  reviewed_by?: string | null;
  language: LanguageCode;
  is_published: boolean;
}

async function adminMutate<T>(
  path: string,
  method: "POST" | "PUT" | "PATCH" | "DELETE",
  body?: unknown,
): Promise<T> {
  const token = getStoredToken();
  if (!token) throw new Error("UNAUTHORIZED");
  const headers: Record<string, string> = {
    Authorization: `Bearer ${token}`,
  };
  if (body !== undefined) {
    headers["Content-Type"] = "application/json";
  }
  const res = await fetch(`${API_BASE_URL}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  if (res.status === 401 || res.status === 403) {
    setStoredToken(null);
    clearAdminQueryCache();
    throw new Error("UNAUTHORIZED");
  }
  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const err = (await res.json()) as { error?: { message?: string } };
      if (err?.error?.message) message = err.error.message;
    } catch {
      // ignore parse failure
    }
    throw new Error(message);
  }
  if (res.status === 204) {
    invalidateAdminQueries();
    return undefined as T;
  }
  const json = (await res.json()) as T;
  invalidateAdminQueries();
  return json;
}

export function fetchAdminScans(params: {
  review_status?: string;
  crop_name?: string;
  predicted_issue?: string;
  q?: string;
  date_from?: string;
  date_to?: string;
  limit?: number;
  offset?: number;
} = {}): Promise<PaginatedAdminScans> {
  const qs = new URLSearchParams();
  if (params.review_status) qs.set("review_status", params.review_status);
  if (params.crop_name?.trim()) qs.set("crop_name", params.crop_name.trim());
  if (params.predicted_issue?.trim()) qs.set("predicted_issue", params.predicted_issue.trim());
  if (params.q?.trim()) qs.set("q", params.q.trim());
  if (params.date_from) qs.set("date_from", params.date_from);
  if (params.date_to) qs.set("date_to", params.date_to);
  if (params.limit !== undefined) qs.set("limit", String(params.limit));
  if (params.offset !== undefined) qs.set("offset", String(params.offset));
  const query = qs.toString();
  return adminGet<PaginatedAdminScans>(`/admin/scans${query ? `?${query}` : ""}`);
}

export const fetchAdminScanDetail = (scanId: string) =>
  adminGet<AdminScanDetail>(`/admin/scans/${encodeURIComponent(scanId)}`);

export const submitScanReview = (scanId: string, payload: ScanReviewRequest) =>
  adminMutate<ScanReviewResult>(`/admin/scans/${encodeURIComponent(scanId)}/review`, "POST", payload);

export function fetchAdminDiseases(params: {
  language?: LanguageCode;
  is_published?: boolean;
  crop_name?: string;
  q?: string;
  limit?: number;
  offset?: number;
} = {}): Promise<PaginatedDiseases> {
  const qs = new URLSearchParams();
  if (params.language) qs.set("language", params.language);
  if (params.is_published !== undefined) qs.set("is_published", String(params.is_published));
  if (params.crop_name?.trim()) qs.set("crop_name", params.crop_name.trim());
  if (params.q?.trim()) qs.set("q", params.q.trim());
  if (params.limit !== undefined) qs.set("limit", String(params.limit));
  if (params.offset !== undefined) qs.set("offset", String(params.offset));
  const query = qs.toString();
  return adminGet<PaginatedDiseases>(`/admin/diseases${query ? `?${query}` : ""}`);
}

export const fetchAdminDiseaseDetail = (diseaseId: string) =>
  adminGet<AdminDiseaseItem>(`/admin/diseases/${encodeURIComponent(diseaseId)}`);

export const createAdminDisease = (payload: DiseasePayload) =>
  adminMutate<AdminDiseaseItem>("/admin/diseases", "POST", payload);

export const updateAdminDisease = (diseaseId: string, payload: Partial<DiseasePayload>) =>
  adminMutate<AdminDiseaseItem>(`/admin/diseases/${encodeURIComponent(diseaseId)}`, "PUT", payload);

// --- Phase 6.4: Agricultural Advisory Management Center ---

export type AdvisoryStatus = "draft" | "under_review" | "approved" | "archived";

export interface AdvisoryAuditItem {
  id: string;
  admin_id: string | null;
  action: string;
  previous_review_status: string | null;
  new_review_status: string | null;
  updated_fields: string[];
  created_at: string;
}

export interface AdminAdvisoryItem {
  id: string;
  disease_id: string;
  crop_name: string | null;
  disease_name: string | null;
  disease_is_published: boolean;
  language: LanguageCode;
  title: string;
  content: string;
  safety_note: string | null;
  region: string | null;
  review_status: AdvisoryStatus;
  is_visible_to_farmers: boolean;
  created_at: string;
  updated_at: string;
}

export interface AdminAdvisoryDetail extends AdminAdvisoryItem {
  audit_history: AdvisoryAuditItem[];
}

export interface PaginatedAdvisories {
  total: number;
  limit: number;
  offset: number;
  items: AdminAdvisoryItem[];
}

export interface AdvisoryPayload {
  disease_id: string;
  language: LanguageCode;
  title: string;
  content: string;
  safety_note?: string | null;
  region?: string | null;
  review_status?: AdvisoryStatus;
}

export function fetchAdminAdvisories(params: {
  language?: LanguageCode;
  review_status?: AdvisoryStatus;
  disease_id?: string;
  crop_name?: string;
  q?: string;
  limit?: number;
  offset?: number;
} = {}): Promise<PaginatedAdvisories> {
  const qs = new URLSearchParams();
  if (params.language) qs.set("language", params.language);
  if (params.review_status) qs.set("review_status", params.review_status);
  if (params.disease_id) qs.set("disease_id", params.disease_id);
  if (params.crop_name?.trim()) qs.set("crop_name", params.crop_name.trim());
  if (params.q?.trim()) qs.set("q", params.q.trim());
  if (params.limit !== undefined) qs.set("limit", String(params.limit));
  if (params.offset !== undefined) qs.set("offset", String(params.offset));
  const query = qs.toString();
  return adminGet<PaginatedAdvisories>(`/admin/advisories${query ? `?${query}` : ""}`);
}

export const fetchAdminAdvisoryDetail = (advisoryId: string) =>
  adminGet<AdminAdvisoryDetail>(`/admin/advisories/${encodeURIComponent(advisoryId)}`);

export const createAdminAdvisory = (payload: AdvisoryPayload) =>
  adminMutate<AdminAdvisoryItem>("/admin/advisories", "POST", payload);

export const updateAdminAdvisory = (advisoryId: string, payload: Partial<AdvisoryPayload>) =>
  adminMutate<AdminAdvisoryItem>(
    `/admin/advisories/${encodeURIComponent(advisoryId)}`,
    "PUT",
    payload,
  );

// --- Phase 6.5: Educational Blog & Content Management ---

export type BlogStatus = "draft" | "published" | "archived";

export interface BlogAuditItem {
  id: string;
  admin_id: string | null;
  action: string;
  previous_status: string | null;
  new_status: string | null;
  updated_fields: string[];
  created_at: string;
}

export interface AdminBlogItem {
  id: string;
  slug: string;
  language: LanguageCode;
  title: string;
  summary: string | null;
  body: string;
  cover_image: string | null;
  status: BlogStatus;
  published_at: string | null;
  seo_title: string | null;
  meta_description: string | null;
  created_at: string;
  updated_at: string;
}

export interface AdminBlogDetail extends AdminBlogItem {
  audit_history: BlogAuditItem[];
}

export interface PaginatedBlogs {
  total: number;
  limit: number;
  offset: number;
  items: AdminBlogItem[];
}

export interface BlogPayload {
  slug: string;
  language: LanguageCode;
  title: string;
  summary?: string | null;
  body: string;
  cover_image?: string | null;
  status?: BlogStatus;
  seo_title?: string | null;
  meta_description?: string | null;
}

export function fetchAdminBlogs(params: {
  language?: LanguageCode;
  status?: BlogStatus;
  q?: string;
  limit?: number;
  offset?: number;
} = {}): Promise<PaginatedBlogs> {
  const qs = new URLSearchParams();
  if (params.language) qs.set("language", params.language);
  if (params.status) qs.set("status", params.status);
  if (params.q?.trim()) qs.set("q", params.q.trim());
  if (params.limit !== undefined) qs.set("limit", String(params.limit));
  if (params.offset !== undefined) qs.set("offset", String(params.offset));
  const query = qs.toString();
  return adminGet<PaginatedBlogs>(`/admin/blogs${query ? `?${query}` : ""}`);
}

export const fetchAdminBlogDetail = (blogId: string) =>
  adminGet<AdminBlogDetail>(`/admin/blogs/${encodeURIComponent(blogId)}`);

export const createAdminBlog = (payload: BlogPayload) =>
  adminMutate<AdminBlogItem>("/admin/blogs", "POST", payload);

export const updateAdminBlog = (blogId: string, payload: Partial<BlogPayload>) =>
  adminMutate<AdminBlogItem>(`/admin/blogs/${encodeURIComponent(blogId)}`, "PUT", payload);

// --- Phase 9: Complete Super Admin Panel Extensions ---

export interface AdminPlotListItem {
  id: string;
  farm_id: string;
  owner_id: string;
  name: string;
  area: number | string | null;
  area_unit: string;
  soil_type: string | null;
  irrigation_type: string | null;
  farm_name: string | null;
  owner_name: string | null;
  crop_count: number;
  created_at: string;
}

export interface PaginatedAdminPlots {
  total: number;
  limit: number;
  offset: number;
  items: AdminPlotListItem[];
}

export interface AdminCropListItem {
  id: string;
  plot_id: string;
  owner_id: string;
  crop_name: string;
  variety: string | null;
  sowing_date: string | null;
  current_stage: string | null;
  status: "planned" | "active" | "harvested" | "archived";
  plot_name: string | null;
  farm_id: string | null;
  farm_name: string | null;
  owner_name: string | null;
  created_at: string;
}

export interface PaginatedAdminCrops {
  total: number;
  limit: number;
  offset: number;
  items: AdminCropListItem[];
}

export interface AdminAnalytics {
  date_from: string | null;
  date_to: string | null;
  summary: {
    new_farmers: number;
    new_farms: number;
    scans_in_range: number;
    pending_reviews_in_range: number;
    reviewed_scans_in_range: number;
    flagged_scans_in_range: number;
    low_confidence_scans_in_range: number;
  };
  scans_by_day: Array<{ date: string; count: number }>;
  farmers_by_day?: Array<{ date: string; count: number }>;
  scans_by_confidence?: Array<{ bucket: string; count: number }>;
  expenses_by_month?: Array<{ month: string; total_inr: number }>;
  scans_by_review_status: Array<{ status: string; count: number }>;
  top_predicted_issues: Array<{ issue: string; count: number }>;
  top_crops: Array<{ crop_name: string; count: number }>;
  farmers_by_language: Array<{ language: string; count: number }>;
  farms_by_state: Array<{ state: string; count: number }>;
}

export interface AiDiagnosticsResult {
  configured: boolean;
  model: string | null;
  timeout_ms: number | null;
  reachable: boolean;
  status_code: number | null;
  error_code: string | null;
  latency_ms: number | null;
}

export interface AdminAiMonitoring {
  total_scans: number;
  scans_last_24h: number;
  scans_last_7d: number;
  low_confidence_count: number;
  low_confidence_rate_pct: number;
  reviewed_count: number;
  pending_review_count: number;
  flagged_count: number;
  models_in_use: Array<{ model_version: string; count: number }>;
  provider: AiDiagnosticsResult;
}

export interface AdminLifecycleAnalytics {
  active_crops: number;
  harvested_crops: number;
  crops_by_status: Array<{ status: string; count: number }>;
  crops_by_stage: Array<{ stage: string; count: number }>;
  total_activities: number;
  activities_by_type: Array<{ activity_type: string; count: number }>;
  total_platform_income: number;
  total_platform_expenses: number;
  currency: string;
}

export function fetchAdminPlots(params: {
  q?: string;
  farm_id?: string;
  soil_type?: string;
  irrigation_type?: string;
  limit?: number;
  offset?: number;
} = {}): Promise<PaginatedAdminPlots> {
  const qs = new URLSearchParams();
  if (params.q?.trim()) qs.set("q", params.q.trim());
  if (params.farm_id) qs.set("farm_id", params.farm_id);
  if (params.soil_type?.trim()) qs.set("soil_type", params.soil_type.trim());
  if (params.irrigation_type?.trim()) qs.set("irrigation_type", params.irrigation_type.trim());
  if (params.limit !== undefined) qs.set("limit", String(params.limit));
  if (params.offset !== undefined) qs.set("offset", String(params.offset));
  const query = qs.toString();
  return adminGet<PaginatedAdminPlots>(`/admin/plots${query ? `?${query}` : ""}`);
}

export function fetchAdminCrops(params: {
  q?: string;
  status?: string;
  plot_id?: string;
  limit?: number;
  offset?: number;
} = {}): Promise<PaginatedAdminCrops> {
  const qs = new URLSearchParams();
  if (params.q?.trim()) qs.set("q", params.q.trim());
  if (params.status) qs.set("status", params.status);
  if (params.plot_id) qs.set("plot_id", params.plot_id);
  if (params.limit !== undefined) qs.set("limit", String(params.limit));
  if (params.offset !== undefined) qs.set("offset", String(params.offset));
  const query = qs.toString();
  return adminGet<PaginatedAdminCrops>(`/admin/crops${query ? `?${query}` : ""}`);
}

export function fetchAdminAnalytics(params: {
  date_from?: string;
  date_to?: string;
} = {}): Promise<AdminAnalytics> {
  const qs = new URLSearchParams();
  if (params.date_from) qs.set("date_from", params.date_from);
  if (params.date_to) qs.set("date_to", params.date_to);
  const query = qs.toString();
  return adminGet<AdminAnalytics>(`/admin/analytics${query ? `?${query}` : ""}`);
}

export const fetchAiDiagnostics = () => adminGet<AiDiagnosticsResult>("/admin/ai-diagnostics");

export const fetchAdminAiMonitoring = () => adminGet<AdminAiMonitoring>("/admin/ai-monitoring");

export const fetchAdminLifecycleAnalytics = () =>
  adminGet<AdminLifecycleAnalytics>("/admin/lifecycle-analytics");

export const updateAdminFarmer = (
  farmerId: string,
  payload: {
    full_name?: string;
    phone?: string | null;
    preferred_language?: LanguageCode;
    district?: string | null;
    state?: string | null;
    is_active?: boolean;
  },
) => adminMutate<AdminFarmerDetail>(`/admin/farmers/${encodeURIComponent(farmerId)}`, "PATCH", payload);

export const updateAdminMe = (payload: {
  full_name?: string;
  phone?: string | null;
  preferred_language?: LanguageCode;
  district?: string | null;
  state?: string | null;
}) => adminMutate<AdminMe>("/admin/me", "PATCH", payload);

export async function updateAdminPassword(newPassword: string): Promise<void> {
  const token = getStoredToken();
  if (!token) throw new Error("UNAUTHORIZED");
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
    throw new Error("Supabase client environment variables are not configured.");
  }
  const res = await fetch(`${SUPABASE_URL.replace(/\/$/, "")}/auth/v1/user`, {
    method: "PUT",
    headers: {
      apikey: SUPABASE_ANON_KEY,
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ password: newPassword }),
  });
  if (!res.ok) {
    let message = `Password update failed (${res.status})`;
    try {
      const err = (await res.json()) as { msg?: string; message?: string };
      if (err.msg || err.message) message = err.msg ?? err.message ?? message;
    } catch {
      // ignore parse failure
    }
    throw new Error(message);
  }
}

export const deleteAdminDisease = (diseaseId: string) =>
  adminMutate<void>(`/admin/diseases/${encodeURIComponent(diseaseId)}`, "DELETE");

export const deleteAdminAdvisory = (advisoryId: string) =>
  adminMutate<void>(`/admin/advisories/${encodeURIComponent(advisoryId)}`, "DELETE");

export const deleteAdminBlog = (blogId: string) =>
  adminMutate<void>(`/admin/blogs/${encodeURIComponent(blogId)}`, "DELETE");

export async function downloadAdminCsv(
  kind: "farmers" | "farms" | "scans",
  filename: string,
): Promise<void> {
  const token = getStoredToken();
  if (!token) throw new Error("UNAUTHORIZED");
  const res = await fetch(`${API_BASE_URL}/admin/exports/${kind}.csv`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (res.status === 401 || res.status === 403) {
    setStoredToken(null);
    clearAdminQueryCache();
    throw new Error("UNAUTHORIZED");
  }
  if (!res.ok) {
    throw new Error(`Export failed (${res.status})`);
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export type ContactMessageStatus = "new" | "in_progress" | "resolved" | "spam";

export interface AdminContactMessage {
  id: string;
  name: string;
  email: string;
  mobile_number: string | null;
  subject: string;
  message: string;
  category: "general" | "technical" | "feedback" | "collaboration";
  language: "en" | "hi" | "mr";
  status: ContactMessageStatus;
  is_read: boolean;
  admin_notes: string | null;
  email_notification_status: string;
  created_at: string;
  updated_at: string;
}

export interface AdminAnnouncement {
  id: string;
  slug: string;
  title: string;
  short_description: string;
  full_description: string;
  category: string;
  featured_image: string | null;
  language: "en" | "hi" | "mr";
  priority: "low" | "normal" | "high" | "urgent";
  status: "draft" | "published" | "archived";
  cta_text: string | null;
  cta_url: string | null;
  start_date: string | null;
  end_date: string | null;
  published_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface PaginatedAdminGeneric<T> {
  total: number;
  limit: number;
  offset: number;
  items: T[];
}

export const listAdminContactMessages = (params: {
  status?: string;
  is_read?: string;
  date_from?: string;
  date_to?: string;
  q?: string;
  limit?: number;
  offset?: number;
}) => {
  const qs = new URLSearchParams();
  if (params.status) qs.set("status", params.status);
  if (params.is_read) qs.set("is_read", params.is_read);
  if (params.date_from) qs.set("date_from", params.date_from);
  if (params.date_to) qs.set("date_to", params.date_to);
  if (params.q) qs.set("q", params.q);
  qs.set("limit", String(params.limit ?? 25));
  qs.set("offset", String(params.offset ?? 0));
  return adminGet<PaginatedAdminGeneric<AdminContactMessage>>(`/admin/contact-messages?${qs.toString()}`);
};

export const updateAdminContactMessage = (
  messageId: string,
  payload: { status?: ContactMessageStatus; is_read?: boolean; admin_notes?: string | null },
) => adminMutate<AdminContactMessage>(`/admin/contact-messages/${encodeURIComponent(messageId)}`, "PATCH", payload);

export const deleteAdminContactMessage = (messageId: string) =>
  adminMutate<void>(`/admin/contact-messages/${encodeURIComponent(messageId)}`, "DELETE");

export const listAdminAnnouncements = (params: {
  language?: string;
  status?: string;
  q?: string;
  limit?: number;
  offset?: number;
}) => {
  const qs = new URLSearchParams();
  if (params.language) qs.set("language", params.language);
  if (params.status) qs.set("status", params.status);
  if (params.q) qs.set("q", params.q);
  qs.set("limit", String(params.limit ?? 50));
  qs.set("offset", String(params.offset ?? 0));
  return adminGet<PaginatedAdminGeneric<AdminAnnouncement>>(`/admin/announcements?${qs.toString()}`);
};

export const createAdminAnnouncement = (payload: Partial<AdminAnnouncement>) =>
  adminMutate<AdminAnnouncement>("/admin/announcements", "POST", payload);

export const updateAdminAnnouncement = (id: string, payload: Partial<AdminAnnouncement>) =>
  adminMutate<AdminAnnouncement>(`/admin/announcements/${encodeURIComponent(id)}`, "PUT", payload);

export const deleteAdminAnnouncement = (id: string) =>
  adminMutate<void>(`/admin/announcements/${encodeURIComponent(id)}`, "DELETE");

export type NotificationCategory = "advisories" | "scan_updates" | "weather_alerts" | "announcements";
export type NotificationTargetType = "all" | "language" | "district" | "crop" | "user_ids";

export interface AdminNotificationStatus {
  fcm_configured: boolean;
  active_devices_count: number;
  total_notifications_sent: number;
  total_deliveries: number;
  failed_deliveries: number;
}

export interface AdminNotificationItem {
  id: string;
  title: string;
  body: string;
  category: NotificationCategory;
  language: string;
  target_type: NotificationTargetType;
  target_payload: Record<string, unknown>;
  deep_link: string;
  status: "pending" | "sent" | "partial" | "failed";
  recipient_count: number;
  delivered_count: number;
  failed_count: number;
  error_summary: string | null;
  created_at: string;
  sent_at: string | null;
}

export const getAdminNotificationStatus = () =>
  adminGet<AdminNotificationStatus>("/admin/notifications/status");

export const listAdminNotifications = (limit = 20, offset = 0) =>
  adminGet<{ items: AdminNotificationItem[]; total: number; fcm_configured: boolean }>(
    `/admin/notifications?limit=${limit}&offset=${offset}`,
  );

export const sendAdminNotification = (payload: {
  title: string;
  body: string;
  category: NotificationCategory;
  language: "mr" | "hi" | "en" | "all";
  target_type: NotificationTargetType;
  target_payload: Record<string, unknown>;
  deep_link: string;
}) =>
  adminMutate<{ notification: AdminNotificationItem; fcm_configured: boolean }>(
    "/admin/notifications",
    "POST",
    payload,
  );

export interface AdminAppRelease {
  available: boolean;
  application_id?: string;
  version_name?: string;
  version_code?: number;
  min_sdk?: number;
  target_sdk?: number;
  filename?: string;
  download_filename?: string;
  download_url?: string;
  size_bytes?: number;
  sha256?: string;
  released_at?: string;
  release_notes?: string | null;
  uploaded_by?: string | null;
}

export const getAdminAppRelease = () => adminGet<AdminAppRelease>("/admin/app-release");

export async function uploadAdminAppRelease(formData: FormData): Promise<AdminAppRelease> {
  const token = getStoredToken();
  if (!token) throw new Error("Not authenticated.");
  const res = await fetch(`${API_BASE_URL}/admin/app-release/upload`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
    },
    body: formData,
  });
  const text = await res.text();
  let parsed: Record<string, unknown> = {};
  try {
    parsed = text ? (JSON.parse(text) as Record<string, unknown>) : {};
  } catch {
    parsed = {};
  }
  if (!res.ok) {
    const errObj = parsed.error as { message?: string } | undefined;
    throw new Error(errObj?.message || `APK upload failed (${res.status}).`);
  }
  return parsed as unknown as AdminAppRelease;
}

export type SettingsCategoryKey =
  | "general"
  | "website"
  | "android"
  | "farmers"
  | "security"
  | "notifications"
  | "ai"
  | "content"
  | "localization"
  | "email"
  | "analytics"
  | "maintenance"
  | "integrations";

export interface AdminSettingsSnapshot {
  settings: Record<SettingsCategoryKey, Record<string, unknown>>;
  defaults: Record<SettingsCategoryKey, Record<string, unknown>>;
  storage_backend: "supabase" | "local_fallback";
  last_updated_at: string | null;
}

export interface AdminSettingsHistoryItem {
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

export interface AdminSystemStatus {
  api: { status: string; app_name: string; app_version: string; node_env: string };
  database: {
    connected: boolean;
    total_farmers: number;
    total_farms: number;
    total_plots: number;
    total_crops: number;
    total_scans: number;
    pending_scan_reviews: number;
  };
  storage: {
    scans_bucket: string;
    signed_url_expires_seconds: number;
    max_upload_mb: number;
    apk_available: boolean;
    apk_version: string | null;
  };
  ai: {
    configured: boolean;
    model: string;
    reachable: boolean;
    latency_ms: number | null;
    error_code: string | null;
  };
  email: {
    smtp_configured: boolean;
    smtp_host: string | null;
    smtp_port: number;
    smtp_use_tls: boolean;
    from_email: string | null;
    admin_contact_email: string | null;
  };
  fcm: {
    configured: boolean;
    project_id: string | null;
  };
}

export const fetchAllAdminSettings = () => adminGet<AdminSettingsSnapshot>("/admin/settings");

export const updateAdminSettingsCategory = (
  category: SettingsCategoryKey,
  payload: Record<string, unknown>,
) =>
  adminMutate<{
    category: SettingsCategoryKey;
    values: Record<string, unknown>;
    storage_backend: "supabase" | "local_fallback";
    updated_at: string;
  }>(`/admin/settings/${encodeURIComponent(category)}`, "PUT", payload);

export const resetAdminSettingsCategory = (category: SettingsCategoryKey) =>
  adminMutate<{
    category: SettingsCategoryKey;
    values: Record<string, unknown>;
    storage_backend: "supabase" | "local_fallback";
    updated_at: string;
  }>(`/admin/settings/${encodeURIComponent(category)}/reset`, "POST", {});

export const resetAdminSettingKey = (category: SettingsCategoryKey, key: string) =>
  adminMutate<{
    category: SettingsCategoryKey;
    values: Record<string, unknown>;
    storage_backend: "supabase" | "local_fallback";
    updated_at: string;
  }>(`/admin/settings/${encodeURIComponent(category)}/reset-key`, "POST", { key });

export const fetchAdminSettingsHistory = (params?: {
  category?: string;
  action?: string;
  q?: string;
  limit?: number;
}) => {
  const qs = new URLSearchParams();
  if (params?.category) qs.set("category", params.category);
  if (params?.action) qs.set("action", params.action);
  if (params?.q) qs.set("q", params.q);
  if (params?.limit) qs.set("limit", String(params.limit));
  return adminGet<{ items: AdminSettingsHistoryItem[]; storage_backend: string }>(
    `/admin/settings/history?${qs.toString()}`,
  );
};

export const fetchAdminSystemStatus = () =>
  adminGet<AdminSystemStatus>("/admin/settings/system-status");

export const sendAdminTestEmail = (to_email?: string) =>
  adminMutate<{ sent: boolean; configured: boolean; status?: string; message: string }>(
    "/admin/settings/test-email",
    "POST",
    to_email ? { to_email } : {},
  );
