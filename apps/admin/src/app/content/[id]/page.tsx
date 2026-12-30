"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { AdminShell } from "@/components/AdminShell";
import { BlogForm } from "@/components/BlogForm";
import { AdminBlogDetail, fetchAdminBlogDetail, updateAdminBlog } from "@/lib/adminApi";

export default function ContentDetailPage() {
  const params = useParams<{ id: string }>();
  const blogId = params?.id ?? "";
  const [item, setItem] = useState<AdminBlogDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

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
      <h1 style={{ margin: "0 0 12px" }}>Edit Blog Article</h1>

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
    </AdminShell>
  );
}
