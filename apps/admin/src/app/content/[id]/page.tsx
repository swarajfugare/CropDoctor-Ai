"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { AdminShell } from "@/components/AdminShell";
import { BlogForm } from "@/components/BlogForm";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { useToast } from "@/components/ToastProvider";
import {
  AdminBlogDetail,
  deleteAdminBlog,
  fetchAdminBlogDetail,
  updateAdminBlog,
} from "@/lib/adminApi";

export default function ContentDetailPage() {
  const router = useRouter();
  const { notify } = useToast();
  const params = useParams<{ id: string }>();
  const blogId = params?.id ?? "";
  const [item, setItem] = useState<AdminBlogDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  async function handleDelete() {
    if (!item) return;
    setDeleting(true);
    try {
      await deleteAdminBlog(item.id);
      notify("Blog article deleted.", "success");
      router.replace("/content");
    } catch (err) {
      notify(err instanceof Error ? err.message : "Delete failed.", "error");
      setConfirmDelete(false);
    } finally {
      setDeleting(false);
    }
  }

  const load = useCallback(async () => {
    if (!blogId) return;
    setLoading(true);
    setError(null);
    try {
      setItem(await fetchAdminBlogDetail(blogId));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load article.");
    } finally {
      setLoading(false);
    }
  }, [blogId]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <AdminShell>
      <div style={{ marginBottom: 14 }}>
        <Link className="link-primary" href="/content">
          ← Back to Blog &amp; Content
        </Link>
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, marginBottom: 12 }}>
        <h1 style={{ margin: 0 }}>Edit Blog Article</h1>
        {item && (
          <button
            type="button"
            className="btn btn-danger btn-sm"
            onClick={() => setConfirmDelete(true)}
          >
            Delete Article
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
        <div style={{ display: "grid", gap: 16 }}>
          <BlogForm
            initial={item}
            submitLabel="Save Article"
            onSubmit={async (payload) => {
              setSavedMsg(null);
              await updateAdminBlog(item.id, payload);
              setSavedMsg("Article saved and recorded in the admin audit log.");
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
                          {a.previous_status ?? "—"} → {a.new_status ?? "—"}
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
        title="Delete Blog Article?"
        message="This permanently removes this article and records the deletion in the audit log."
        confirmLabel="Delete"
        danger
        busy={deleting}
        onConfirm={() => void handleDelete()}
        onCancel={() => setConfirmDelete(false)}
      />
    </AdminShell>
  );
}
