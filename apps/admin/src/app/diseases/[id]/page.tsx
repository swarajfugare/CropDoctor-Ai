"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { AdminShell } from "@/components/AdminShell";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { DiseaseForm } from "@/components/DiseaseForm";
import { useToast } from "@/components/ToastProvider";
import {
  AdminDiseaseItem,
  deleteAdminDisease,
  fetchAdminDiseaseDetail,
  updateAdminDisease,
} from "@/lib/adminApi";

export default function DiseaseDetailPage() {
  const router = useRouter();
  const { notify } = useToast();
  const params = useParams<{ id: string }>();
  const diseaseId = params?.id ?? "";
  const [item, setItem] = useState<AdminDiseaseItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  async function handleDelete() {
    if (!item) return;
    setDeleting(true);
    try {
      await deleteAdminDisease(item.id);
      notify("Disease entry deleted.", "success");
      router.replace("/diseases");
    } catch (err) {
      notify(err instanceof Error ? err.message : "Delete failed.", "error");
      setConfirmDelete(false);
    } finally {
      setDeleting(false);
    }
  }

  useEffect(() => {
    if (!diseaseId) return;
    setLoading(true);
    setError(null);
    fetchAdminDiseaseDetail(diseaseId)
      .then(setItem)
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load entry."))
      .finally(() => setLoading(false));
  }, [diseaseId]);

  return (
    <AdminShell>
      <div style={{ marginBottom: 14 }}>
        <Link className="link-primary" href="/diseases">
          ← Back to Disease Knowledge
        </Link>
      </div>

      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, marginBottom: 12 }}>
        <h1 style={{ margin: 0 }}>Edit Disease Knowledge</h1>
        {item && (
          <button
            type="button"
            className="btn btn-danger btn-sm"
            onClick={() => setConfirmDelete(true)}
          >
            Delete Entry
          </button>
        )}
      </div>

      {error && <div className="error">{error}</div>}
      {savedMsg && (
        <div
          className="card"
          style={{
            background: "var(--primary-soft)",
            borderColor: "var(--primary)",
            marginBottom: 14,
          }}
        >
          {savedMsg}
        </div>
      )}

      {loading ? (
        <div className="card">
          <div className="skeleton" style={{ width: "40%" }} />
          <div className="skeleton" style={{ width: "85%" }} />
        </div>
      ) : item ? (
        <DiseaseForm
          initial={item}
          submitLabel="Save Changes"
          onSubmit={async (payload) => {
            setSavedMsg(null);
            const updated = await updateAdminDisease(item.id, payload);
            setItem(updated);
            setSavedMsg("Changes saved and recorded in the admin audit log.");
          }}
        />
      ) : null}
      <ConfirmDialog
        open={confirmDelete}
        title="Delete Disease Knowledge Entry?"
        message="This permanently removes this disease entry and records the deletion in the audit log."
        confirmLabel="Delete"
        danger
        busy={deleting}
        onConfirm={() => void handleDelete()}
        onCancel={() => setConfirmDelete(false)}
      />
    </AdminShell>
  );
}
