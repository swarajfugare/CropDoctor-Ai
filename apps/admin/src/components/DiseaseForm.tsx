"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";
import { AdminDiseaseItem, DiseasePayload, LanguageCode } from "@/lib/adminApi";

interface DiseaseFormProps {
  initial?: AdminDiseaseItem;
  submitLabel: string;
  onSubmit: (payload: DiseasePayload) => Promise<void>;
}

export function DiseaseForm({ initial, submitLabel, onSubmit }: DiseaseFormProps) {
  const [cropName, setCropName] = useState(initial?.crop_name ?? "");
  const [diseaseName, setDiseaseName] = useState(initial?.disease_name ?? "");
  const [language, setLanguage] = useState<LanguageCode>(initial?.language ?? "en");
  const [symptoms, setSymptoms] = useState(initial?.symptoms ?? "");
  const [prevention, setPrevention] = useState(initial?.prevention ?? "");
  const [advisory, setAdvisory] = useState(initial?.advisory ?? "");
  const [sourceUrl, setSourceUrl] = useState(initial?.source_url ?? "");
  const [reviewedBy, setReviewedBy] = useState(initial?.reviewed_by ?? "");
  const [isPublished, setIsPublished] = useState(initial?.is_published ?? false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (isPublished && !reviewedBy.trim()) {
      setError("Unreviewed content cannot be published. Enter a Reviewer name first.");
      return;
    }
    setSaving(true);
    try {
      await onSubmit({
        crop_name: cropName.trim(),
        disease_name: diseaseName.trim(),
        language,
        symptoms: symptoms.trim(),
        prevention: prevention.trim() || null,
        advisory: advisory.trim() || null,
        source_url: sourceUrl.trim() || null,
        reviewed_by: reviewedBy.trim() || null,
        is_published: isPublished,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save disease knowledge entry.");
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
        <strong>Editorial safety note:</strong> Do not add unverified pesticide dosages or
        chemical treatment prescriptions. Use responsible, source-backed preventive and general
        crop-care guidance.
      </div>

      {error && <div className="error">{error}</div>}

      <div className="form-grid">
        <label className="field">
          <span className="field-label">Crop Name <span className="field-required">*</span></span>
          <input
            className="input"
            required
            value={cropName}
            onChange={(e) => setCropName(e.target.value)}
            placeholder="e.g., Tomato"
          />
        </label>

        <label className="field">
          <span className="field-label">Disease / Issue Name <span className="field-required">*</span></span>
          <input
            className="input"
            required
            value={diseaseName}
            onChange={(e) => setDiseaseName(e.target.value)}
            placeholder="e.g., Early Blight"
          />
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
      </div>

      <label style={{ display: "grid", gap: 6 }}>
        <span className="muted">Symptoms *</span>
        <textarea
          className="input"
          required
          rows={3}
          value={symptoms}
          onChange={(e) => setSymptoms(e.target.value)}
          placeholder="Describe observable symptoms carefully without diagnostic overclaims."
        />
      </label>

      <label style={{ display: "grid", gap: 6 }}>
        <span className="muted">Prevention</span>
        <textarea
          className="input"
          rows={3}
          value={prevention}
          onChange={(e) => setPrevention(e.target.value)}
          placeholder="Cultural practices, airflow, sanitation, crop rotation, resistant varieties."
        />
      </label>

      <label style={{ display: "grid", gap: 6 }}>
        <span className="muted">General Management Guidance</span>
        <textarea
          className="input"
          rows={3}
          value={advisory}
          onChange={(e) => setAdvisory(e.target.value)}
          placeholder="General guidance and when to consult a local agriculture officer or KVK."
        />
      </label>

      <div className="grid" style={{ marginTop: 0 }}>
        <label style={{ display: "grid", gap: 6 }}>
          <span className="muted">Source Reference URL</span>
          <input
            className="input"
            type="url"
            value={sourceUrl}
            onChange={(e) => setSourceUrl(e.target.value)}
            placeholder="https://..."
          />
        </label>

        <label style={{ display: "grid", gap: 6 }}>
          <span className="muted">Reviewed By (required to publish)</span>
          <input
            className="input"
            value={reviewedBy}
            onChange={(e) => setReviewedBy(e.target.value)}
            placeholder="Name / role of qualified reviewer"
          />
        </label>
      </div>

      <label style={{ display: "flex", alignItems: "center", gap: 8, cursor: "pointer" }}>
        <input
          type="checkbox"
          checked={isPublished}
          onChange={(e) => setIsPublished(e.target.checked)}
        />
        <span>Published (requires Reviewer name; drafts stay hidden from farmers)</span>
      </label>

      <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
        <button className="btn" type="submit" disabled={saving}>
          {saving ? "Saving…" : submitLabel}
        </button>
        <Link className="btn-outline" href="/diseases" style={{ textDecoration: "none" }}>
          Cancel
        </Link>
      </div>
    </form>
  );
}
