"use client";

import Link from "next/link";
import { FormEvent, useEffect, useState } from "react";
import {
  AdminAdvisoryItem,
  AdminDiseaseItem,
  AdvisoryPayload,
  AdvisoryStatus,
  fetchAdminDiseases,
  LanguageCode,
} from "@/lib/adminApi";

interface AdvisoryFormProps {
  initial?: AdminAdvisoryItem;
  submitLabel: string;
  onSubmit: (payload: AdvisoryPayload) => Promise<void>;
}

export function AdvisoryForm({ initial, submitLabel, onSubmit }: AdvisoryFormProps) {
  const [diseases, setDiseases] = useState<AdminDiseaseItem[]>([]);
  const [diseaseId, setDiseaseId] = useState(initial?.disease_id ?? "");
  const [language, setLanguage] = useState<LanguageCode>(initial?.language ?? "en");
  const [title, setTitle] = useState(initial?.title ?? "");
  const [content, setContent] = useState(initial?.content ?? "");
  const [safetyNote, setSafetyNote] = useState(initial?.safety_note ?? "");
  const [region, setRegion] = useState(initial?.region ?? "");
  const [reviewStatus, setReviewStatus] = useState<AdvisoryStatus>(initial?.review_status ?? "draft");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchAdminDiseases({ limit: 100 })
      .then((res) => {
        setDiseases(res.items);
        if (!initial && !diseaseId && res.items.length > 0) {
          setDiseaseId(res.items[0].id);
        }
      })
      .catch(() => {
        // Non-fatal: user can retry or see empty state
      });
  }, [initial, diseaseId]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (!diseaseId) {
      setError("Select a linked disease knowledge entry first.");
      return;
    }
    setSaving(true);
    try {
      await onSubmit({
        disease_id: diseaseId,
        language,
        title: title.trim(),
        content: content.trim(),
        safety_note: safetyNote.trim() || null,
        region: region.trim() || null,
        review_status: initial ? undefined : reviewStatus,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save advisory.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="card" onSubmit={handleSubmit} style={{ display: "grid", gap: 14 }}>
      <div
        style={{
          background: "#f2f7f2",
          border: "1px solid var(--border)",
          borderRadius: 10,
          padding: 12,
          fontSize: "0.86rem",
          color: "var(--muted)",
        }}
      >
        <strong>Agricultural content safety:</strong> Do not invent pesticide dosages, chemical
        prescriptions, or guaranteed recovery claims. Farmers only see advisories that are{" "}
        <code>approved</code> and linked to a <code>published</code> disease knowledge entry.
      </div>

      {error && <div className="error">{error}</div>}

      <div className="form-grid">
        <label className="field">
          <span className="field-label">Linked Disease Knowledge <span className="field-required">*</span></span>
          <select
            className="select"
            required
            value={diseaseId}
            onChange={(e) => setDiseaseId(e.target.value)}
          >
            {diseases.length === 0 ? (
              <option value="">No disease entries found — create one first</option>
            ) : (
              diseases.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.crop_name} — {d.disease_name} ({d.language.toUpperCase()})
                  {d.is_published ? " [Published]" : " [Draft]"}
                </option>
              ))
            )}
          </select>
        </label>

        <label className="field">
          <span className="field-label">Language <span className="field-required">*</span></span>
          <select
            className="select"
            value={language}
            onChange={(e) => setLanguage(e.target.value as LanguageCode)}
          >
            <option value="en">English (EN)</option>
            <option value="hi">Hindi (HI)</option>
            <option value="mr">Marathi (MR)</option>
          </select>
        </label>

        {!initial && (
          <label style={{ display: "grid", gap: 6 }}>
            <span className="muted">Initial Status</span>
            <select
              className="select"
              value={reviewStatus}
              onChange={(e) => setReviewStatus(e.target.value as AdvisoryStatus)}
            >
              <option value="draft">Draft</option>
              <option value="under_review">Under Review</option>
            </select>
          </label>
        )}
      </div>

      <label className="field">
        <span className="field-label">Advisory Title <span className="field-required">*</span></span>
        <input
          className="input"
          required
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Concise farmer-friendly headline"
        />
      </label>

      <label className="field">
        <span className="field-label">Preventive &amp; Management Guidance <span className="field-required">*</span></span>
        <textarea
          className="input"
          required
          rows={5}
          value={content}
          onChange={(e) => setContent(e.target.value)}
          placeholder="Describe preventive steps, crop hygiene, monitoring, and when to consult a local agricultural officer or KVK."
        />
      </label>

      <div className="grid" style={{ marginTop: 0 }}>
        <label style={{ display: "grid", gap: 6 }}>
          <span className="muted">Safety Note</span>
          <textarea
            className="input"
            rows={2}
            value={safetyNote}
            onChange={(e) => setSafetyNote(e.target.value)}
            placeholder="Important cautions or disclaimer shown to farmers."
          />
        </label>

        <label style={{ display: "grid", gap: 6 }}>
          <span className="muted">Region (optional)</span>
          <input
            className="input"
            value={region}
            onChange={(e) => setRegion(e.target.value)}
            placeholder="e.g., Maharashtra"
          />
        </label>
      </div>

      <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
        <button className="btn" type="submit" disabled={saving || diseases.length === 0}>
          {saving ? "Saving…" : submitLabel}
        </button>
        <Link className="btn-outline" href="/advisories" style={{ textDecoration: "none" }}>
          Cancel
        </Link>
      </div>
    </form>
  );
}
