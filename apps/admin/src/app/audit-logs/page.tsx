"use client";

import { useCallback, useEffect, useState } from "react";
import { AdminShell } from "@/components/AdminShell";
import { AuditLogItem, fetchAuditLogs } from "@/lib/adminApi";

export default function AuditLogsPage() {
  const [logs, setLogs] = useState<AuditLogItem[] | null>(null);
  const [actionFilter, setActionFilter] = useState("");
  const [targetFilter, setTargetFilter] = useState("");
  const [limit, setLimit] = useState(50);
  const [selected, setSelected] = useState<AuditLogItem | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const res = await fetchAuditLogs({
        limit,
        action: actionFilter || undefined,
        target_type: targetFilter || undefined,
      });
      setLogs(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load audit logs.");
    }
  }, [limit, actionFilter, targetFilter]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <AdminShell>
      <h1 style={{ marginTop: 0 }}>Audit Logs</h1>
      <p className="muted">Immutable record of administrative actions across CropDoctor AI.</p>

      <div className="toolbar">
        <input
          className="input"
          placeholder="Filter by exact action (e.g. farmer:deactivate)"
          value={actionFilter}
          onChange={(e) => setActionFilter(e.target.value)}
        />
        <select
          className="select"
          aria-label="Target type filter"
          value={targetFilter}
          onChange={(e) => setTargetFilter(e.target.value)}
        >
          <option value="">All Targets</option>
          <option value="profile">Profile</option>
          <option value="scan_report">Scan Report</option>
          <option value="disease_knowledge">Disease Knowledge</option>
          <option value="advisory_content">Advisory Content</option>
          <option value="blog_post">Blog Post</option>
          <option value="export">CSV Export</option>
        </select>
        <select
          className="select"
          aria-label="Rows limit"
          value={String(limit)}
          onChange={(e) => setLimit(Number(e.target.value))}
        >
          <option value="25">Last 25</option>
          <option value="50">Last 50</option>
          <option value="100">Last 100</option>
          <option value="200">Last 200</option>
        </select>
        <button type="button" className="btn" onClick={() => void load()}>
          Refresh
        </button>
      </div>

      {error && <div className="error">{error}</div>}
      {!logs && !error && <div className="card">Loading audit logs…</div>}
      {logs && logs.length === 0 && (
        <div className="card">No administrative actions matched the current filters.</div>
      )}
      {logs && logs.length > 0 && (
        <div className="card">
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Timestamp</th>
                  <th>Action</th>
                  <th>Target</th>
                  <th>Details</th>
                </tr>
              </thead>
              <tbody>
                {logs.map((l) => (
                  <tr key={l.id}>
                    <td>{new Date(l.created_at).toLocaleString()}</td>
                    <td><code>{l.action}</code></td>
                    <td>
                      {l.target_type}
                      {l.target_id ? (
                        <div className="muted">
                          <code>{l.target_id.slice(0, 8)}…</code>
                        </div>
                      ) : null}
                    </td>
                    <td>
                      <button
                        type="button"
                        className="btn-outline btn-sm"
                        onClick={() => setSelected(l)}
                      >
                        Inspect
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {selected && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Audit log details">
          <div className="modal-card" style={{ maxWidth: 580 }}>
            <h3 style={{ marginTop: 0 }}>Audit Entry Details</h3>
            <p className="muted" style={{ marginBottom: 8 }}>
              <strong>Action:</strong> <code>{selected.action}</code>
              <br />
              <strong>Target:</strong> {selected.target_type} ({selected.target_id ?? "—"})
              <br />
              <strong>Admin ID:</strong> <code>{selected.admin_id ?? "—"}</code>
              <br />
              <strong>Timestamp:</strong> {new Date(selected.created_at).toLocaleString()}
            </p>
            <pre
              style={{
                background: "var(--bg)",
                padding: 12,
                borderRadius: 10,
                overflowX: "auto",
                fontSize: "0.82rem",
              }}
            >
              {JSON.stringify(selected.metadata, null, 2)}
            </pre>
            <div style={{ display: "flex", justifyContent: "flex-end", marginTop: 12 }}>
              <button type="button" className="btn" onClick={() => setSelected(null)}>
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </AdminShell>
  );
}
