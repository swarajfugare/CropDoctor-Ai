"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { FormEvent, useCallback, useEffect, useState } from "react";
import { AdminShell } from "@/components/AdminShell";
import {
  AdminScanDetail,
  fetchAdminScanDetail,
  ReviewAction,
  submitScanReview,
} from "@/lib/adminApi";

const ACTION_LABELS: Record<ReviewAction, string> = {
  confirm_prediction: "Confirm AI prediction",
  correct_classification: "Correct classification",
  mark_inconclusive: "Mark as inconclusive",
  flag_poor_quality: "Flag image as poor quality",
  request_rescan: "Request another scan",
};

export default function ScanDetailPage() {
  const params = useParams<{ id: string }>();
  const scanId = params?.id ?? "";
  const [scan, setScan] = useState<AdminScanDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [action, setAction] = useState<ReviewAction>("confirm_prediction");
  const [classification, setClassification] = useState("");
  const [notes, setNotes] = useState("");
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitMsg, setSubmitMsg] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!scanId) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetchAdminScanDetail(scanId);
      setScan(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load scan detail.");
    } finally {
      setLoading(false);
    }
  }, [scanId]);

  useEffect(() => {
    void load();
  }, [load]);

  function onPrepareReview(e: FormEvent) {
    e.preventDefault();
    setSubmitMsg(null);
    setError(null);
    if (action === "correct_classification" && !classification.trim()) {
      setError("Enter a human-reviewed classification when correcting the AI prediction.");
      return;
    }
    setConfirmOpen(true);
  }

  async function onConfirmReview() {
    if (!scan) return;
    setSubmitting(true);
    setError(null);
    try {
      await submitScanReview(scan.id, {
        action,
        reviewed_classification: classification.trim() || undefined,
        reviewer_notes: notes.trim() || undefined,
        expected_review_status: scan.review_status,
      });
      setConfirmOpen(false);
      setClassification("");
      setNotes("");
      setSubmitMsg(
        "Human review recorded in the audit log. Original AI prediction was preserved unchanged.",
      );
      await load();
    } catch (err) {
      setConfirmOpen(false);
      setError(err instanceof Error ? err.message : "Failed to submit human review.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AdminShell>
      <div style={{ marginBottom: 14 }}>
        <Link className="link-primary" href="/scans">
          ← Back to Scan Review Center
        </Link>
      </div>

      {error && <div className="error">{error}</div>}
      {submitMsg && (
        <div
          className="card"
          style={{
            background: "var(--primary-soft)",
            borderColor: "var(--primary)",
            marginBottom: 14,
          }}
        >
          {submitMsg}
        </div>
      )}

      {loading ? (
        <div className="card">
          <div className="skeleton" style={{ width: "40%" }} />
          <div className="skeleton" style={{ width: "85%" }} />
          <div className="skeleton" style={{ width: "70%" }} />
        </div>
      ) : scan ? (
        <div style={{ display: "grid", gap: 16 }}>
          <div className="card">
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                flexWrap: "wrap",
                gap: 10,
                marginBottom: 12,
              }}
            >
              <div>
                <h1 style={{ margin: "0 0 4px", fontSize: "1.3rem" }}>
                  Scan <code>{scan.id}</code>
                </h1>
                <p className="muted" style={{ margin: 0 }}>
                  Farmer:{" "}
                  <Link className="link-primary" href={`/farmers/${scan.owner_id}`}>
                    {scan.owner_name ?? scan.owner_id}
                  </Link>{" "}
                  · Farm:{" "}
                  <Link className="link-primary" href={`/farms/${scan.farm_id}`}>
                    {scan.farm_name ?? scan.farm_id}
                  </Link>{" "}
                  · Crop: {scan.crop_name ?? "—"}
                </p>
              </div>
              <span
                className={`badge ${
                  scan.review_status === "reviewed"
                    ? "badge-active"
                    : scan.review_status === "flagged"
                      ? "badge-inactive"
                      : "badge-neutral"
                }`}
              >
                {scan.review_status}
              </span>
            </div>

            <div className="grid">
              <div>
                <h3>Private Scan Image (15-min signed URL)</h3>
                {scan.image_signed_url ? (
                  <img
                    src={scan.image_signed_url}
                    alt={`Crop scan ${scan.id}`}
                    style={{
                      width: "100%",
                      maxWidth: 380,
                      borderRadius: 12,
                      border: "1px solid var(--border)",
                      display: "block",
                    }}
                  />
                ) : (
                  <p className="muted">
                    Signed image URL is unavailable (storage not configured or object missing).
                  </p>
                )}
              </div>

              <div style={{ display: "grid", gap: 10, alignContent: "start" }}>
                <div
                  style={{
                    border: "1px solid var(--border)",
                    borderRadius: 12,
                    padding: 12,
                    background: "#fafcfa",
                  }}
                >
                  <div className="muted" style={{ fontSize: "0.78rem", marginBottom: 4 }}>
                    ORIGINAL AI SCREENING OUTPUT (IMMUTABLE)
                  </div>
                  <div style={{ fontWeight: 700, fontSize: "1.1rem" }}>{scan.predicted_issue}</div>
                  <div className="muted" style={{ marginTop: 4 }}>
                    Confidence (not calibrated probability):{" "}
                    <strong>
                      {scan.confidence != null
                        ? `${(Number(scan.confidence) * 100).toFixed(2)}%`
                        : "—"}
                    </strong>{" "}
                    {scan.is_low_confidence && "(Low confidence)"}
                  </div>
                  <div className="muted">
                    Model: <code>{scan.model_version}</code> · Field accuracy note: PlantDoc
                    test accuracy is 32.75%.
                  </div>
                </div>

                <div>
                  <h3>Farmer Notes</h3>
                  <div>{scan.farmer_notes ?? "No notes provided."}</div>
                </div>

                <div>
                  <h3>Latest Reviewer Notes</h3>
                  <div>{scan.admin_notes ?? "Not reviewed yet."}</div>
                </div>

                <div>
                  <h3>Image / Inference Metadata</h3>
                  <pre
                    style={{
                      background: "#f4f7f3",
                      padding: 10,
                      borderRadius: 8,
                      fontSize: "0.8rem",
                      overflowX: "auto",
                      margin: 0,
                    }}
                  >
                    {JSON.stringify(scan.inference_meta ?? {}, null, 2)}
                  </pre>
                </div>
              </div>
            </div>
          </div>

          <form className="card" onSubmit={onPrepareReview} style={{ display: "grid", gap: 12 }}>
            <h2 style={{ margin: 0, fontSize: "1.1rem" }}>Submit Human Review</h2>
            <p className="muted" style={{ margin: 0 }}>
              Human reviews are recorded separately in the immutable audit log and never overwrite
              the original AI model prediction.
            </p>
            <div className="grid" style={{ marginTop: 0 }}>
              <label style={{ display: "grid", gap: 6 }}>
                <span className="muted">Review Action</span>
                <select
                  className="select"
                  value={action}
                  onChange={(e) => setAction(e.target.value as ReviewAction)}
                >
                  {(Object.keys(ACTION_LABELS) as ReviewAction[]).map((k) => (
                    <option key={k} value={k}>
                      {ACTION_LABELS[k]}
                    </option>
                  ))}
                </select>
              </label>

              <label style={{ display: "grid", gap: 6 }}>
                <span className="muted">
                  Human-Reviewed Classification{" "}
                  {action === "correct_classification" ? "*" : "(optional)"}
                </span>
                <input
                  className="input"
                  value={classification}
                  onChange={(e) => setClassification(e.target.value)}
                  placeholder="e.g., tomato_late_blight"
                />
              </label>
            </div>

            <label style={{ display: "grid", gap: 6 }}>
              <span className="muted">Reviewer Notes</span>
              <textarea
                className="input"
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Document reasoning, image quality observations, or guidance."
              />
            </label>

            <div>
              <button className="btn" type="submit" disabled={submitting}>
                Review &amp; Confirm
              </button>
            </div>
          </form>

          {confirmOpen && (
            <div
              className="card"
              role="dialog"
              aria-modal="true"
              style={{ borderColor: "var(--primary)", background: "#f7fbf7" }}
            >
              <h3 style={{ marginTop: 0 }}>Confirm Human Review Submission</h3>
              <p className="muted">
                Action: <strong>{ACTION_LABELS[action]}</strong>
                <br />
                Original AI prediction (preserved): <code>{scan.predicted_issue}</code>
                {classification.trim() && (
                  <>
                    <br />
                    Human-reviewed classification: <code>{classification.trim()}</code>
                  </>
                )}
              </p>
              <div style={{ display: "flex", gap: 8 }}>
                <button
                  className="btn"
                  type="button"
                  disabled={submitting}
                  onClick={() => void onConfirmReview()}
                >
                  {submitting ? "Submitting…" : "Confirm & Record Audit Log"}
                </button>
                <button
                  className="btn-outline"
                  type="button"
                  disabled={submitting}
                  onClick={() => setConfirmOpen(false)}
                >
                  Cancel
                </button>
              </div>
            </div>
          )}

          <div className="card">
            <h2 style={{ margin: "0 0 10px", fontSize: "1.05rem" }}>Farmer Feedback</h2>
            {scan.feedback.length === 0 ? (
              <p className="muted" style={{ margin: 0 }}>
                No farmer feedback submitted for this scan.
              </p>
            ) : (
              <div className="table-wrap">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Type</th>
                      <th>Comment</th>
                      <th>Date</th>
                    </tr>
                  </thead>
                  <tbody>
                    {scan.feedback.map((f) => (
                      <tr key={f.id}>
                        <td>{f.feedback_type}</td>
                        <td>{f.comment ?? "—"}</td>
                        <td>{new Date(f.created_at).toLocaleString()}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="card">
            <h2 style={{ margin: "0 0 10px", fontSize: "1.05rem" }}>
              Immutable Human Review History
            </h2>
            {scan.review_history.length === 0 ? (
              <p className="muted" style={{ margin: 0 }}>
                No human reviews recorded yet.
              </p>
            ) : (
              <div className="table-wrap">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Timestamp</th>
                      <th>Action</th>
                      <th>Original AI</th>
                      <th>Human Classification</th>
                      <th>Status Change</th>
                      <th>Notes</th>
                    </tr>
                  </thead>
                  <tbody>
                    {scan.review_history.map((h) => (
                      <tr key={h.id}>
                        <td>{new Date(h.created_at).toLocaleString()}</td>
                        <td>{h.review_action ?? h.action}</td>
                        <td>{h.original_predicted_issue ?? "—"}</td>
                        <td>{h.reviewed_classification ?? "—"}</td>
                        <td>
                          {h.previous_review_status ?? "—"} → {h.new_review_status ?? "—"}
                        </td>
                        <td>{h.reviewer_notes ?? "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      ) : null}
    </AdminShell>
  );
}
