"use client";

import { useState } from "react";
import { AdminShell } from "@/components/AdminShell";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { useToast } from "@/components/ToastProvider";
import { invalidateAdminQueries } from "@/lib/adminQueryCache";
import { useAdminQuery } from "@/lib/useAdminQuery";
import {
  AdminAnnouncement,
  createAdminAnnouncement,
  deleteAdminAnnouncement,
  listAdminAnnouncements,
  updateAdminAnnouncement,
} from "@/lib/adminApi";

export default function AnnouncementsPage() {
  const { notify: showToast } = useToast();
  const [lang, setLang] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [q, setQ] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<AdminAnnouncement | null>(null);

  const [showCreate, setShowCreate] = useState(false);
  const [title, setTitle] = useState("");
  const [slug, setSlug] = useState("");
  const [shortDesc, setShortDesc] = useState("");
  const [fullDesc, setFullDesc] = useState("");
  const [formLang, setFormLang] = useState<"mr" | "hi" | "en">("mr");
  const [priority, setPriority] = useState<"low" | "normal" | "high" | "urgent">("normal");
  const [formStatus, setFormStatus] = useState<"draft" | "published">("published");

  const queryKey = `admin:announcements:${lang}:${statusFilter}:${q}`;
  const announcementsQuery = useAdminQuery(
    queryKey,
    () =>
      listAdminAnnouncements({
        language: lang || undefined,
        status: statusFilter || undefined,
        q: q || undefined,
        limit: 50,
      }),
    { staleTimeMs: 120_000, gcTimeMs: 20 * 60_000 },
  );

  const items = announcementsQuery.data?.items ?? [];
  const total = announcementsQuery.data?.total ?? 0;
  const loading = announcementsQuery.isLoading;

  const load = async () => {
    invalidateAdminQueries("admin:announcements");
    await announcementsQuery.refetch(true);
  };

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    try {
      await createAdminAnnouncement({
        title,
        slug,
        short_description: shortDesc,
        full_description: fullDesc,
        language: formLang,
        priority,
        status: formStatus,
      });
      showToast("Announcement created.", "success");
      setShowCreate(false);
      setTitle("");
      setSlug("");
      setShortDesc("");
      setFullDesc("");
      await load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Create failed.", "error");
    }
  }

  async function togglePublish(a: AdminAnnouncement) {
    const nextStatus = a.status === "published" ? "archived" : "published";
    try {
      await updateAdminAnnouncement(a.id, { status: nextStatus });
      showToast(`Announcement ${nextStatus}.`, "success");
      await load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Update failed.", "error");
    }
  }

  return (
    <AdminShell>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12, marginBottom: 16 }}>
        <div>
          <h1 style={{ margin: 0 }}>Announcements</h1>
          <p style={{ margin: "4px 0 0", color: "var(--muted)" }}>
            Manage informational platform announcements ({total} total).
          </p>
        </div>
        <button type="button" className="btn" onClick={() => setShowCreate((v) => !v)}>
          {showCreate ? "Cancel" : "+ New Announcement"}
        </button>
      </div>

      {showCreate && (
        <form className="card" onSubmit={(e) => void handleCreate(e)} style={{ display: "grid", gap: 12, marginBottom: 16 }}>
          <input className="input" placeholder="Slug (e.g. crop-scan-update)" value={slug} onChange={(e) => setSlug(e.target.value)} required />
          <input className="input" placeholder="Title" value={title} onChange={(e) => setTitle(e.target.value)} required />
          <input className="input" placeholder="Short description" value={shortDesc} onChange={(e) => setShortDesc(e.target.value)} required />
          <textarea className="input" rows={4} placeholder="Full description" value={fullDesc} onChange={(e) => setFullDesc(e.target.value)} required />
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
            <select className="input" value={formLang} onChange={(e) => setFormLang(e.target.value as "mr" | "hi" | "en")}>
              <option value="mr">Marathi (mr)</option>
              <option value="hi">Hindi (hi)</option>
              <option value="en">English (en)</option>
            </select>
            <select className="input" value={priority} onChange={(e) => setPriority(e.target.value as "low" | "normal" | "high" | "urgent")}>
              <option value="low">Low</option>
              <option value="normal">Normal</option>
              <option value="high">High</option>
              <option value="urgent">Urgent</option>
            </select>
            <select className="input" value={formStatus} onChange={(e) => setFormStatus(e.target.value as "draft" | "published")}>
              <option value="published">Published</option>
              <option value="draft">Draft</option>
            </select>
          </div>
          <div>
            <button type="submit" className="btn">Create Announcement</button>
          </div>
        </form>
      )}

      <div className="card" style={{ marginBottom: 16, display: "flex", gap: 10, flexWrap: "wrap" }}>
        <input className="input" placeholder="Search title or slug…" value={q} onChange={(e) => setQ(e.target.value)} style={{ flex: "1 1 220px" }} />
        <select className="input" value={lang} onChange={(e) => setLang(e.target.value)} style={{ width: 150 }}>
          <option value="">All Languages</option>
          <option value="mr">Marathi</option>
          <option value="hi">Hindi</option>
          <option value="en">English</option>
        </select>
        <select className="input" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} style={{ width: 150 }}>
          <option value="">All Statuses</option>
          <option value="published">Published</option>
          <option value="draft">Draft</option>
          <option value="archived">Archived</option>
        </select>
      </div>

      <div className="card" style={{ overflowX: "auto" }}>
        {loading ? (
          <p>Loading announcements…</p>
        ) : items.length === 0 ? (
          <p style={{ color: "var(--muted)" }}>No announcements found.</p>
        ) : (
          <table className="table" style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead>
              <tr>
                <th align="left">Title</th>
                <th align="left">Language</th>
                <th align="left">Priority</th>
                <th align="left">Status</th>
                <th align="right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {items.map((a) => (
                <tr key={a.id}>
                  <td>
                    <div style={{ fontWeight: 600 }}>{a.title}</div>
                    <div style={{ fontSize: "0.82rem", color: "var(--muted)" }}>{a.short_description}</div>
                  </td>
                  <td>{a.language}</td>
                  <td><span className="pill">{a.priority}</span></td>
                  <td><span className="pill">{a.status}</span></td>
                  <td align="right">
                    <button type="button" className="btn-outline" style={{ padding: "4px 10px", fontSize: "0.8rem", marginRight: 6 }} onClick={() => void togglePublish(a)}>
                      {a.status === "published" ? "Archive" : "Publish"}
                    </button>
                    <button type="button" className="btn-outline" style={{ padding: "4px 10px", fontSize: "0.8rem", color: "#b91c1c" }} onClick={() => setDeleteTarget(a)}>
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Announcement"
        message={`Delete announcement "${deleteTarget?.title ?? ""}"?`}
        confirmLabel="Delete"
        danger
        onConfirm={async () => {
          if (!deleteTarget) return;
          await deleteAdminAnnouncement(deleteTarget.id);
          setDeleteTarget(null);
          showToast("Announcement deleted.", "success");
          await load();
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </AdminShell>
  );
}
