"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { AdminShell } from "@/components/AdminShell";
import { AdvisoryForm } from "@/components/AdvisoryForm";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { useToast } from "@/components/ToastProvider";
import {
  AdminAdvisoryDetail,
  AdvisoryStatus,
  deleteAdminAdvisory,
  fetchAdminAdvisoryDetail,
  updateAdminAdvisory,
} from "@/lib/adminApi";

const NEXT_ACTIONS: Record<AdvisoryStatus, { label: string; next: AdvisoryStatus }[]> = {
  draft: [
    { label: "Submit for Review", next: "under_review" },
    { label: "Archive", next: "archived" },
  ],
  under_review: [
    { label: "Approve Advisory", next: "approved" },
    { label: "Return to Draft", next: "draft" },
    { label: "Archive", next: "archived" },
  ],
  approved: [
    { label: "Unpublish (Return to Draft)", next: "draft" },
    { label: "Archive", next: "archived" },
  ],
  archived: [{ label: "Restore to Draft", next: "draft" }],
};

export default function AdvisoryDetailPage() {
  const router = useRouter();
  const { notify } = useToast();
  const params = useParams<{ id: string }>();
  const advisoryId = params?.id ?? "";
  const [item, setItem] = useState<AdminAdvisoryDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [pendingTransition, setPendingTransition] = useState<{
    label: string;
    next: AdvisoryStatus;
  } | null>(null);
  const [transitioning, setTransitioning] = useState(false);

  const load = useCallback(async () => {
    if (!advisoryId) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetchAdminAdvisoryDetail(advisoryId);
      setItem(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load advisory.");
    } finally {
      setLoading(false);
    }
  }, [advisoryId]);

  useEffect(() => {
    void load();
  }, [load]);

  async function confirmTransition() {
    if (!item || !pendingTransition) return;
    setTransitioning(true);
    setError(null);
    setMsg(null);
    try {
      await updateAdminAdvisory(item.id, { review_status: pendingTransition.next });
      setPendingTransition(null);
      setMsg(`Status updated to '${pendingTransition.next}' and recorded in the audit log.`);
      await load();
    } catch (err) {
      setPendingTransition(null);
      setError(err instanceof Error ? err.message : "Status transition failed.");
    } finally {
      setTransitioning(false);
    }
  }

  async function handleDelete() {
    if (!item) return;
    setDeleting(true);
    try {
      await deleteAdminAdvisory(item.id);
      notify("Advisory deleted.", "success");
      router.replace("/advisories");
    } catch (err) {
      notify(err instanceof Error ? err.message : "Delete failed.", "error");
      setConfirmDelete(false);
    } finally {
      setDeleting(false);
    }
  }

  return (
    <AdminShell>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
        <Link className="link-primary" href="/advisories">
          ← Back to Advisory Management
        </Link>
        {item && (
          <button
            type="button"
            className="btn btn-danger btn-sm"
            onClick={() => setConfirmDelete(true)}
          >
            Delete Advisory
          </button>
        )}
      </div>

      {error && <div className="error">{error}</div>}
      {msg && (
        <div
          className="card"
          style={{
            background: "var(--primary-soft)",
            borderColor: "var(--primary)",
            marginBottom: 14,
          }}
        >
          {msg}
        </div>
      )}

      {loading ? (
        <div className="card">
          <div className="skeleton" style={{ width: "40%" }} />
          <div className="skeleton" style={{ width: "85%" }} />
        </div>
      ) : item ? (
        <div style={{ display: "grid", gap: 16 }}>
          <div className="card">
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "flex-start",
                flexWrap: "wrap",
                gap: 12,
              }}
            >
              <div>
                <h1 style={{ margin: "0 0 4px", fontSize: "1.3rem" }}>{item.title}</h1>
                <p className="muted" style={{ margin: 0 }}>
                  {item.crop_name ?? "—"} / {item.disease_name ?? "—"} ·{" "}
                  {item.language.toUpperCase()} · Disease published:{" "}
                  <strong>{item.disease_is_published ? "Yes" : "No"}</strong>
                </p>
              </div>
              <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                <span
                  className={`badge ${
                    item.review_status === "approved"
                      ? "badge-active"
                      : item.review_status === "archived"
                        ? "badge-inactive"
                        : "badge-neutral"
                  }`}
                >
                  {item.review_status}
                </span>
                <span
                  className={`badge ${
                    item.is_visible_to_farmers ? "badge-active" : "badge-neutral"
                  }`}
                >
                  {item.is_visible_to_farmers ? "Visible to farmers" : "Hidden from farmers"}
                </span>
              </div>
            </div>

            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 14 }}>
              {NEXT_ACTIONS[item.review_status].map((act) => (
                <button
                  key={act.next}
                  className={act.next === "approved" ? "btn" : "btn-outline"}
                  type="button"
                  onClick={() => setPendingTransition(act)}
                >
                  {act.label}
                </button>
              ))}
            </div>
          </div>

          {pendingTransition && (
            <div
              className="card"
              role="dialog"
              aria-modal="true"
              style={{ borderColor: "var(--primary)", background: "#f7fbf7" }}
            >
              <h3 style={{ marginTop: 0 }}>Confirm Status Transition</h3>
              <p className="muted">
                Change status from <code>{item.review_status}</code> to{" "}
                <code>{pendingTransition.next}</code>?
                {pendingTransition.next === "approved" && !item.disease_is_published && (
                  <>
                    <br />
                    Note: The linked disease entry is still a draft, so farmers will not see this
                    advisory until the disease entry is also published.
                  </>
                )}
              </p>
              <div style={{ display: "flex", gap: 8 }}>
                <button
                  className="btn"
                  type="button"
                  disabled={transitioning}
                  onClick={() => void confirmTransition()}
                >
                  {transitioning ? "Updating…" : `Confirm: ${pendingTransition.label}`}
                </button>
                <button
                  className="btn-outline"
                  type="button"
                  disabled={transitioning}
                  onClick={() => setPendingTransition(null)}
                >
                  Cancel
                </button>
              </div>
            </div>
          )}

          <AdvisoryForm
            initial={item}
            submitLabel="Save Content Changes"
            onSubmit={async (payload) => {
              setMsg(null);
              await updateAdminAdvisory(item.id, payload);
              setMsg("Changes saved and recorded in the admin audit log.");
              await load();
            }}
          />

          <div className="card">
            <h2 style={{ margin: "0 0 10px", fontSize: "1.05rem" }}>Audit History</h2>
            {item.audit_history.length === 0 ? (
              <p className="muted" style={{ margin: 0 }}>
                No audit entries recorded yet.
              </p>
            ) : (
              <div className="table-wrap">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Timestamp</th>
                      <th>Action</th>
                      <th>Status Change</th>
                      <th>Updated Fields</th>
                    </tr>
                  </thead>
                  <tbody>
                    {item.audit_history.map((a) => (
                      <tr key={a.id}>
                        <td>{new Date(a.created_at).toLocaleString()}</td>
                        <td>{a.action}</td>
                        <td>
                          {a.previous_review_status ?? "—"} → {a.new_review_status ?? "—"}
                        </td>
                        <td>{a.updated_fields.join(", ") || "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      ) : null}
      <ConfirmDialog
        open={confirmDelete}
        title="Delete Advisory?"
        message="This permanently removes this advisory and records the deletion in the audit log."
        confirmLabel="Delete"
        danger
        busy={deleting}
        onConfirm={() => void handleDelete()}
        onCancel={() => setConfirmDelete(false)}
      />
    </AdminShell>
  );
}
