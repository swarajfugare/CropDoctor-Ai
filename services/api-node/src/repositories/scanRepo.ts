import { throwSupabaseDbError } from "../utils/errors.js";
import { NodeApiConfig } from "../config/env.js";
import { createServiceStorageClient, createUserSupabaseClient } from "./supabaseClient.js";

export class DuplicateClientRecordError extends Error {
  constructor() {
    super("Duplicate client_record_id");
  }
}

export interface ScanReportRecord {
  id: string;
  owner_id: string;
  farm_id: string;
  plot_id: string | null;
  crop_id: string | null;
  disease_id: string | null;
  client_record_id: string | null;
  image_path: string;
  predicted_issue: string;
  confidence: number | string | null;
  model_version: string;
  is_low_confidence: boolean;
  review_status: string;
  farmer_notes: string | null;
  inference_meta: Record<string, unknown>;
  deleted_at?: string | null;
  created_at: string;
  updated_at?: string;
}

export interface ScanFeedbackRecord {
  id: string;
  scan_id: string;
  user_id: string;
  feedback_type: string;
  comment: string | null;
  created_at: string;
}

export interface DiseaseKnowledgeRecord {
  id: string;
  crop_name: string;
  disease_name: string;
  symptoms: string;
  prevention: string | null;
  advisory: string | null;
  source_url: string | null;
  reviewed_by: string | null;
  reviewed_at: string | null;
  language: string;
}

export interface AdvisoryContentRecord {
  id: string;
  disease_id: string;
  content: string;
  safety_note: string | null;
  language: string;
}

export interface ScanCreateInput {
  id: string;
  owner_id: string;
  farm_id: string;
  plot_id: string | null;
  crop_id: string | null;
  disease_id: string | null;
  client_record_id: string | null;
  image_path: string;
  predicted_issue: string;
  confidence: number | null;
  model_version: string;
  is_low_confidence: boolean;
  review_status: string;
  farmer_notes: string | null;
  inference_meta: Record<string, unknown>;
}

export interface ScanRepository {
  getByClientRecordId(
    ownerId: string,
    clientRecordId: string,
    accessToken: string,
  ): Promise<ScanReportRecord | null>;
  createScan(accessToken: string, input: ScanCreateInput): Promise<ScanReportRecord>;
  listScans(
    ownerId: string,
    accessToken: string,
    filters: { farm_id?: string; plot_id?: string; crop_id?: string; limit?: number },
  ): Promise<ScanReportRecord[]>;
  getByIdAndOwner(
    scanId: string,
    ownerId: string,
    accessToken: string,
  ): Promise<ScanReportRecord | null>;
  createFeedback(
    scanId: string,
    userId: string,
    accessToken: string,
    feedbackType: string,
    comment: string | null,
  ): Promise<ScanFeedbackRecord>;
  updateInferenceMeta?(
    scanId: string,
    ownerId: string,
    accessToken: string,
    inferenceMeta: Record<string, unknown>,
  ): Promise<ScanReportRecord | null>;
  findPublishedKnowledge(
    predictedIssue: string,
    language: string,
    accessToken: string,
  ): Promise<{ disease: DiseaseKnowledgeRecord | null; advisory: AdvisoryContentRecord | null }>;
  findActiveShareByCodeHash?(codeHash: string): Promise<Record<string, unknown> | null>;
  isShareJtiRevoked?(jti: string): Promise<boolean>;
}

const SCAN_COLS =
  "id, owner_id, farm_id, plot_id, crop_id, disease_id, client_record_id, image_path, predicted_issue, confidence, model_version, is_low_confidence, review_status, farmer_notes, inference_meta, created_at, updated_at";
const FEEDBACK_COLS = "id, scan_id, user_id, feedback_type, comment, created_at";
const DISEASE_COLS =
  "id, crop_name, disease_name, symptoms, prevention, advisory, source_url, reviewed_by, reviewed_at, language";
const ADVISORY_COLS = "id, disease_id, content, safety_note, language";

export class SupabaseScanRepository implements ScanRepository {
  constructor(private readonly cfg: NodeApiConfig) {}

  async getByClientRecordId(
    ownerId: string,
    clientRecordId: string,
    accessToken: string,
  ): Promise<ScanReportRecord | null> {
    const sb = createUserSupabaseClient(this.cfg, accessToken);
    const { data, error } = await sb
      .from("scan_reports")
      .select(SCAN_COLS)
      .eq("owner_id", ownerId)
      .eq("client_record_id", clientRecordId)
      .is("deleted_at", null)
      .maybeSingle();
    if (error) throwSupabaseDbError("scan_reports", "query", error);
    return (data as ScanReportRecord | null) ?? null;
  }

  async createScan(accessToken: string, input: ScanCreateInput): Promise<ScanReportRecord> {
    const sb = createUserSupabaseClient(this.cfg, accessToken);
    const { data, error } = await sb
      .from("scan_reports")
      .insert(input)
      .select(SCAN_COLS)
      .single();
    if (error) {
      if (error.code === "23505") throw new DuplicateClientRecordError();
      throw new Error(error.message);
    }
    return data as ScanReportRecord;
  }

  async listScans(
    ownerId: string,
    accessToken: string,
    filters: { farm_id?: string; plot_id?: string; crop_id?: string; limit?: number },
  ): Promise<ScanReportRecord[]> {
    const sb = createUserSupabaseClient(this.cfg, accessToken);
    let q = sb
      .from("scan_reports")
      .select(SCAN_COLS)
      .eq("owner_id", ownerId)
      .is("deleted_at", null);
    if (filters.farm_id) q = q.eq("farm_id", filters.farm_id);
    if (filters.plot_id) q = q.eq("plot_id", filters.plot_id);
    if (filters.crop_id) q = q.eq("crop_id", filters.crop_id);
    const { data, error } = await q
      .order("created_at", { ascending: false })
      .limit(filters.limit ?? 50);
    if (error) throwSupabaseDbError("scan_reports", "query", error);
    return (data as ScanReportRecord[]) ?? [];
  }

  async getByIdAndOwner(
    scanId: string,
    ownerId: string,
    accessToken: string,
  ): Promise<ScanReportRecord | null> {
    const sb = createUserSupabaseClient(this.cfg, accessToken);
    const { data, error } = await sb
      .from("scan_reports")
      .select(SCAN_COLS)
      .eq("id", scanId)
      .eq("owner_id", ownerId)
      .is("deleted_at", null)
      .maybeSingle();
    if (error) throwSupabaseDbError("scan_reports", "query", error);
    return (data as ScanReportRecord | null) ?? null;
  }

  async createFeedback(
    scanId: string,
    userId: string,
    accessToken: string,
    feedbackType: string,
    comment: string | null,
  ): Promise<ScanFeedbackRecord> {
    const sb = createUserSupabaseClient(this.cfg, accessToken);
    const { data, error } = await sb
      .from("scan_feedback")
      .insert({
        scan_id: scanId,
        user_id: userId,
        feedback_type: feedbackType,
        comment,
      })
      .select(FEEDBACK_COLS)
      .single();
    if (error) throwSupabaseDbError("scan_reports", "query", error);
    return data as ScanFeedbackRecord;
  }

  async updateInferenceMeta(
    scanId: string,
    ownerId: string,
    accessToken: string,
    inferenceMeta: Record<string, unknown>,
  ): Promise<ScanReportRecord | null> {
    const sb = createUserSupabaseClient(this.cfg, accessToken);
    const { data, error } = await sb
      .from("scan_reports")
      .update({ inference_meta: inferenceMeta })
      .eq("id", scanId)
      .eq("owner_id", ownerId)
      .is("deleted_at", null)
      .select(SCAN_COLS)
      .maybeSingle();
    if (error) throwSupabaseDbError("scan_reports", "update", error);
    return (data as ScanReportRecord | null) ?? null;
  }

  async findPublishedKnowledge(
    predictedIssue: string,
    language: string,
    accessToken: string,
  ): Promise<{ disease: DiseaseKnowledgeRecord | null; advisory: AdvisoryContentRecord | null }> {
    const normalized = predictedIssue.replace(/_/g, " ").trim().toLowerCase();
    if (!normalized || normalized === "unable to identify reliably") {
      return { disease: null, advisory: null };
    }
    const sb = createUserSupabaseClient(this.cfg, accessToken);
    const langs = language === "en" ? ["en"] : [language, "en"];
    for (const lang of langs) {
      const { data: diseases, error } = await sb
        .from("disease_knowledge")
        .select(DISEASE_COLS)
        .eq("is_published", true)
        .eq("language", lang);
      if (error || !diseases) continue;
      const match = (diseases as DiseaseKnowledgeRecord[]).find(
        (item) =>
          normalized.includes(item.disease_name.toLowerCase()) ||
          `${item.crop_name} ${item.disease_name}`.toLowerCase().includes(normalized),
      );
      if (match) {
        const { data: adv } = await sb
          .from("advisory_content")
          .select(ADVISORY_COLS)
          .eq("disease_id", match.id)
          .eq("review_status", "approved")
          .eq("language", lang)
          .limit(1)
          .maybeSingle();
        return {
          disease: match,
          advisory: (adv as AdvisoryContentRecord | null) ?? null,
        };
      }
    }
    return { disease: null, advisory: null };
  }

  async findActiveShareByCodeHash(codeHash: string): Promise<Record<string, unknown> | null> {
    if (!this.cfg.supabaseUrl || !this.cfg.supabaseServiceRoleKey) return null;
    try {
      const sb = createServiceStorageClient(this.cfg);
      const { data, error } = await sb
        .from("scan_reports")
        .select("inference_meta")
        .is("deleted_at", null)
        .eq("inference_meta->share_state->>short_code_hash", codeHash)
        .maybeSingle();
      if (error || !data) return null;
      const meta = (data as { inference_meta?: Record<string, unknown> }).inference_meta;
      const shareState = meta?.share_state;
      return shareState && typeof shareState === "object"
        ? (shareState as Record<string, unknown>)
        : null;
    } catch {
      return null;
    }
  }

  async isShareJtiRevoked(jti: string): Promise<boolean> {
    if (!this.cfg.supabaseUrl || !this.cfg.supabaseServiceRoleKey) return false;
    try {
      const sb = createServiceStorageClient(this.cfg);
      const { data, error } = await sb
        .from("scan_reports")
        .select("id")
        .is("deleted_at", null)
        .eq("inference_meta->share_state->>revoked_jti", jti)
        .limit(1)
        .maybeSingle();
      return !error && Boolean(data);
    } catch {
      return false;
    }
  }
}
