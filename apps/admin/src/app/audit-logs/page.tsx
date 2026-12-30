"use client";

import { useEffect, useState } from "react";
import { AdminShell } from "@/components/AdminShell";
import { AuditLogItem, fetchAuditLogs } from "@/lib/adminApi";

export default function AuditLogsPage() {
  const [logs, setLogs] = useState<AuditLogItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchAuditLogs()
      .then(setLogs)
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load audit logs."));
  }, []);

  return (
    <AdminShell>
      <h1 style={{ marginTop: 0 }}>Audit Logs</h1>
      {error && <div className="error">{error}</div>}
      {!logs && !error && <div className="card">Loading audit logs…</div>}
      {logs && logs.length === 0 && (
        <div className="card">No administrative actions have been recorded yet.</div>
      )}
      {logs && logs.length > 0 && (
        <div className="card">
          <table className="table">
            <thead>
              <tr><th>Timestamp</th><th>Action</th><th>Target</th></tr>
            </thead>
            <tbody>
              {logs.map((l) => (
                <tr key={l.id}>
                  <td>{l.created_at}</td>
                  <td>{l.action}</td>
                  <td>{l.target_type}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </AdminShell>
  );
}
