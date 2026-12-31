"use client";

import { useCallback, useEffect, useState } from "react";
import { AdminShell } from "@/components/AdminShell";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { useToast } from "@/components/ToastProvider";
import {
  AdminContactMessage,
  ContactMessageStatus,
  deleteAdminContactMessage,
  listAdminContactMessages,
  updateAdminContactMessage,
} from "@/lib/adminApi";

const PAGE_SIZE = 20;

export default function ContactMessagesPage() {
  const { notify: showToast } = useToast();
  const [items, setItems] = useState<AdminContactMessage[]>([]);
  const [total, setTotal] = useState(0);
  const [offset, setOffset] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [q, setQ] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [readFilter, setReadFilter] = useState("");
  const [dateFrom, setDateFrom] = useState("");

  const [selected, setSelected] = useState<AdminContactMessage | null>(null);
  const [editStatus, setEditStatus] = useState<ContactMessageStatus>("new");
  const [editNotes, setEditNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<AdminContactMessage | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await listAdminContactMessages({
        q: q || undefined,
        status: statusFilter || undefined,
        is_read: readFilter || undefined,
        date_from: dateFrom ? `${dateFrom}T00:00:00.000Z` : undefined,
        limit: PAGE_SIZE,
        offset,
      });
      setItems(res.items);
      setTotal(res.total);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load contact messages.");
    } finally {
      setLoading(false);
    }
  }, [dateFrom, offset, q, readFilter, statusFilter]);

  useEffect(() => {
    void load();
  }, [load]);

  async function openDetail(msg: AdminContactMessage) {
    setSelected(msg);
    setEditStatus(msg.status);
    setEditNotes(msg.admin_notes ?? "");
    if (!msg.is_read) {
      try {
        const updated = await updateAdminContactMessage(msg.id, { is_read: true });
        setSelected(updated);
        setItems((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
      } catch {
        // non-blocking
      }
    }
  }

  async function handleSaveSelected() {
    if (!selected) return;
    setSaving(true);
    try {
      const updated = await updateAdminContactMessage(selected.id, {
        status: editStatus,
        admin_notes: editNotes.trim() || null,
      });
      setSelected(updated);
      setItems((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
      showToast("Contact message updated.", "success");
    } catch (e) {
      showToast(e instanceof Error ? e.message : "Update failed.", "error");
    } finally {
      setSaving(false);
    }
  }

  async function handleToggleRead(msg: AdminContactMessage) {
    try {
      const updated = await updateAdminContactMessage(msg.id, { is_read: !msg.is_read });
      if (selected?.id === msg.id) setSelected(updated);
      setItems((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
      showToast(updated.is_read ? "Marked as read." : "Marked as unread.", "success");
    } catch (e) {
      showToast(e instanceof Error ? e.message : "Update failed.", "error");
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    try {
      await deleteAdminContactMessage(deleteTarget.id);
      if (selected?.id === deleteTarget.id) setSelected(null);
      setDeleteTarget(null);
      showToast("Contact message deleted.", "success");
      await load();
    } catch (e) {
      showToast(e instanceof Error ? e.message : "Delete failed.", "error");
    }
  }

  return (
    <AdminShell>
      <div className="page-header">
        <div>
          <h1>Contact Messages</h1>
          <p className="muted" style={{ margin: 0 }}>
            Review, triage, and manage public website enquiries ({total} total).
          </p>
        </div>
      </div>

      <div className="kpi-grid" style={{ marginBottom: 16 }}>
        <div className="kpi-card">
          <span className="kpi-label">Total Loaded</span>
          <div className="metric" style={{ fontSize: "1.5rem" }}>{total}</div>
        </div>
        <div className="kpi-card">
          <span className="kpi-label">Unread (Page)</span>
          <div className="metric" style={{ fontSize: "1.5rem" }}>{items.filter((m) => !m.is_read).length}</div>
        </div>
        <div className="kpi-card">
          <span className="kpi-label">New (Page)</span>
          <div className="metric" style={{ fontSize: "1.5rem" }}>{items.filter((m) => m.status === "new").length}</div>
        </div>
        <div className="kpi-card">
          <span className="kpi-label">In Progress (Page)</span>
          <div className="metric" style={{ fontSize: "1.5rem" }}>{items.filter((m) => m.status === "in_progress").length}</div>
        </div>
        <div className="kpi-card">
          <span className="kpi-label">Resolved (Page)</span>
          <div className="metric" style={{ fontSize: "1.5rem" }}>{items.filter((m) => m.status === "resolved").length}</div>
        </div>
      </div>

      <div className="card" style={{ marginBottom: 16, display: "flex", gap: 10, flexWrap: "wrap" }}>
        <input
          className="input"
          placeholder="Search name, email, mobile, or subject…"
          value={q}
          onChange={(e) => {
            setOffset(0);
            setQ(e.target.value);
          }}
          style={{ flex: "1 1 240px" }}
        />
        <select
          className="input"
          value={statusFilter}
          onChange={(e) => {
            setOffset(0);
            setStatusFilter(e.target.value);
          }}
          style={{ width: 160 }}
        >
          <option value="">All Statuses</option>
          <option value="new">New</option>
          <option value="in_progress">In Progress</option>
          <option value="resolved">Resolved</option>
          <option value="spam">Spam</option>
        </select>
        <select
          className="input"
          value={readFilter}
          onChange={(e) => {
            setOffset(0);
            setReadFilter(e.target.value);
          }}
          style={{ width: 150 }}
        >
          <option value="">Read &amp; Unread</option>
          <option value="false">Unread Only</option>
          <option value="true">Read Only</option>
        </select>
        <input
          className="input"
          type="date"
          value={dateFrom}
          onChange={(e) => {
            setOffset(0);
            setDateFrom(e.target.value);
          }}
          style={{ width: 160 }}
          aria-label="Submitted after date"
        />
      </div>

      {error && <div className="card" style={{ color: "#b91c1c", marginBottom: 16 }}>{error}</div>}

      <div style={{ display: "grid", gridTemplateColumns: selected ? "1.15fr 0.85fr" : "1fr", gap: 16, alignItems: "start" }}>
        <div className="card" style={{ overflowX: "auto" }}>
          {loading ? (
            <p>Loading contact messages…</p>
          ) : items.length === 0 ? (
            <p style={{ color: "var(--muted)" }}>No contact messages found.</p>
          ) : (
            <table className="table" style={{ width: "100%", borderCollapse: "collapse" }}>
              <thead>
                <tr>
                  <th align="left">Sender</th>
                  <th align="left">Subject</th>
                  <th align="left">Category</th>
                  <th align="left">Status</th>
                  <th align="left">Submitted</th>
                  <th align="right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {items.map((msg) => (
                  <tr
                    key={msg.id}
                    style={{
                      fontWeight: msg.is_read ? 400 : 700,
                      background: selected?.id === msg.id ? "rgba(22, 163, 74, 0.08)" : undefined,
                      cursor: "pointer",
                    }}
                    onClick={() => void openDetail(msg)}
                  >
                    <td>
                      <div>{msg.name}</div>
                      <div style={{ fontSize: "0.82rem", color: "var(--muted)" }}>{msg.email}</div>
                      {msg.mobile_number && (
                        <div style={{ fontSize: "0.8rem", color: "var(--muted)" }}>{msg.mobile_number}</div>
                      )}
                    </td>
                    <td>{msg.subject}</td>
                    <td>{msg.category}</td>
                    <td>
                      <span className="pill">{msg.status}</span>
                      {!msg.is_read && (
                        <span className="pill" style={{ marginLeft: 6, background: "#fef3c7", color: "#92400e" }}>
                          unread
                        </span>
                      )}
                    </td>
                    <td style={{ fontSize: "0.85rem" }}>{new Date(msg.created_at).toLocaleString()}</td>
                    <td align="right" onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        className="btn-outline"
                        style={{ padding: "4px 10px", fontSize: "0.8rem", marginRight: 6 }}
                        onClick={() => void handleToggleRead(msg)}
                      >
                        {msg.is_read ? "Mark Unread" : "Mark Read"}
                      </button>
                      <button
                        type="button"
                        className="btn-outline"
                        style={{ padding: "4px 10px", fontSize: "0.8rem", color: "#b91c1c" }}
                        onClick={() => setDeleteTarget(msg)}
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {total > PAGE_SIZE && (
            <div style={{ display: "flex", justifyContent: "space-between", marginTop: 14 }}>
              <button
                type="button"
                className="btn-outline"
                disabled={offset === 0}
                onClick={() => setOffset((o) => Math.max(0, o - PAGE_SIZE))}
              >
                Previous
              </button>
              <span>
                Showing {offset + 1}–{Math.min(offset + PAGE_SIZE, total)} of {total}
              </span>
              <button
                type="button"
                className="btn-outline"
                disabled={offset + PAGE_SIZE >= total}
                onClick={() => setOffset((o) => o + PAGE_SIZE)}
              >
                Next
              </button>
            </div>
          )}
        </div>

        {selected && (
          <div className="card" style={{ display: "grid", gap: 12 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <h2 style={{ margin: 0, fontSize: "1.15rem" }}>{selected.subject}</h2>
              <button type="button" className="btn-outline" onClick={() => setSelected(null)}>
                Close
              </button>
            </div>
            <div style={{ fontSize: "0.9rem", color: "var(--muted)" }}>
              <div><strong>From:</strong> {selected.name} ({selected.email})</div>
              {selected.mobile_number && <div><strong>Mobile:</strong> {selected.mobile_number}</div>}
              <div><strong>Category:</strong> {selected.category} · <strong>Language:</strong> {selected.language}</div>
              <div><strong>Submitted:</strong> {new Date(selected.created_at).toLocaleString()}</div>
            </div>
            <div style={{ padding: 12, background: "#f8fafc", borderRadius: 10, whiteSpace: "pre-line" }}>
              {selected.message}
            </div>
            <label style={{ display: "grid", gap: 6 }}>
              <span><strong>Status</strong></span>
              <select
                className="input"
                value={editStatus}
                onChange={(e) => setEditStatus(e.target.value as ContactMessageStatus)}
              >
                <option value="new">New</option>
                <option value="in_progress">In Progress</option>
                <option value="resolved">Resolved</option>
                <option value="spam">Spam</option>
              </select>
            </label>
            <label style={{ display: "grid", gap: 6 }}>
              <span><strong>Admin Notes</strong></span>
              <textarea
                className="input"
                rows={4}
                value={editNotes}
                onChange={(e) => setEditNotes(e.target.value)}
                placeholder="Internal notes for support follow-up…"
              />
            </label>
            <div style={{ display: "flex", gap: 8 }}>
              <button type="button" className="btn" disabled={saving} onClick={() => void handleSaveSelected()}>
                {saving ? "Saving…" : "Save Changes"}
              </button>
              <button type="button" className="btn-outline" onClick={() => void handleToggleRead(selected)}>
                {selected.is_read ? "Mark Unread" : "Mark Read"}
              </button>
            </div>
          </div>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Contact Message"
        message={`Delete message "${deleteTarget?.subject ?? ""}" from ${deleteTarget?.name ?? ""}?`}
        confirmLabel="Delete"
        danger
        onConfirm={() => void handleConfirmDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
    </AdminShell>
  );
}
