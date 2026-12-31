"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { AdminShell } from "@/components/AdminShell";
import { DailyBarChart, HorizontalDistribution, LineTrendChart } from "@/components/SvgCharts";
import { useToast } from "@/components/ToastProvider";
import {
  AdminAnalytics,
  AdminOverview,
  AiDiagnosticsResult,
  AuditLogItem,
  fetchAdminAnalytics,
  fetchAdminOverview,
  fetchAiDiagnostics,
  fetchAuditLogs,
} from "@/lib/adminApi";

export default function DashboardPage() {
  const { notify } = useToast();
  const [data, setData] = useState<AdminOverview | null>(null);
  const [analytics, setAnalytics] = useState<AdminAnalytics | null>(null);
  const [logs, setLogs] = useState<AuditLogItem[]>([]);
  const [diag, setDiag] = useState<AiDiagnosticsResult | null>(null);
  const [checkingDiag, setCheckingDiag] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([
      fetchAdminOverview(),
      fetchAdminAnalytics(),
      fetchAuditLogs({ limit: 5 }),
    ])
      .then(([ov, an, au]) => {
        setData(ov);
        setAnalytics(an);
        setLogs(au);
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load overview."));
  }, []);

  async function runDiagnostics() {
    setCheckingDiag(true);
    try {
      const res = await fetchAiDiagnostics();
      setDiag(res);
      notify(
        res.reachable ? "Gemini AI endpoint reachable." : `AI check: ${res.error_code ?? "unreachable"}`,
        res.reachable ? "success" : "error",
      );
    } catch (err) {
      notify(err instanceof Error ? err.message : "Diagnostics check failed", "error");
    } finally {
      setCheckingDiag(false);
    }
  }

  return (
    <AdminShell>
      <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 12 }}>
        <div>
          <h1 style={{ marginTop: 0, marginBottom: 4 }}>Dashboard Overview</h1>
          <p className="muted" style={{ marginTop: 0 }}>
            Live totals directly from Supabase PostgreSQL. No mock or fabricated metrics.
          </p>
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "flex-start" }}>
          <Link href="/scans" className="btn" style={{ textDecoration: "none" }}>
            Review Scans
          </Link>
          <Link href="/analytics" className="btn-outline" style={{ textDecoration: "none" }}>
            Analytics & Exports
          </Link>
        </div>
      </div>

      {error && <div className="error">{error}</div>}
      {!data && !error && <div className="card">Loading live platform totals…</div>}

      {data && (
        <>
          <div className="grid">
            <div className="card"><h3>Total Farmers</h3><div className="metric">{data.total_farmers}</div></div>
            <div className="card"><h3>Total Farms</h3><div className="metric">{data.total_farms}</div></div>
            <div className="card"><h3>Total Plots</h3><div className="metric">{data.total_plots}</div></div>
            <div className="card"><h3>Total Crops</h3><div className="metric">{data.total_crops}</div></div>
            <div className="card"><h3>Total Scans</h3><div className="metric">{data.total_scans}</div></div>
            <div className="card"><h3>Pending Scan Reviews</h3><div className="metric">{data.pending_scan_reviews}</div></div>
            <div className="card"><h3>Published Diseases</h3><div className="metric">{data.published_diseases}</div></div>
            <div className="card"><h3>Approved Advisories</h3><div className="metric">{data.approved_advisories}</div></div>
          </div>

          <div className="grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))" }}>
            <div className="card">
              <h3>Recent Scan Activity (Daily)</h3>
              <DailyBarChart data={analytics?.scans_by_day ?? []} />
            </div>
            <div className="card">
              <h3>Farmer Registrations (Daily)</h3>
              <LineTrendChart data={analytics?.farmers_by_day ?? []} seriesLabel="Farmers" />
            </div>
            <div className="card">
              <h3>Scan Review Distribution</h3>
              <HorizontalDistribution
                items={(analytics?.scans_by_review_status ?? []).map((s) => ({
                  label: s.status,
                  count: s.count,
                }))}
              />
            </div>
          </div>

          <div className="card" style={{ marginTop: 16 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
              <div>
                <h3 style={{ marginBottom: 4 }}>AI Inference Status</h3>
                <p style={{ margin: 0 }}>
                  {data.ai_model_ready
                    ? `Model configured: ${data.model_version ?? "ready"} (note: baseline not yet field-validated; human review preserved)`
                    : "No AI model credentials currently configured."}
                </p>
              </div>
              <button
                type="button"
                className="btn-outline btn-sm"
                disabled={checkingDiag}
                onClick={runDiagnostics}
              >
                {checkingDiag ? "Checking…" : "Run AI Health Check"}
              </button>
            </div>
            {diag && (
              <div className="muted" style={{ marginTop: 10 }}>
                Reachable: <strong>{diag.reachable ? "Yes" : "No"}</strong> | Model:{" "}
                <code>{diag.model ?? "—"}</code> | Latency:{" "}
                {diag.latency_ms !== null ? `${diag.latency_ms}ms` : "—"}
                {diag.error_code ? ` | Error: ${diag.error_code}` : ""}
              </div>
            )}
          </div>

          <div className="card" style={{ marginTop: 16 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
              <h3 style={{ margin: 0 }}>Recent Admin Activity</h3>
              <Link href="/audit-logs" className="link-primary">
                View all logs →
              </Link>
            </div>
            {logs.length === 0 ? (
              <p className="muted" style={{ margin: 0 }}>No administrative actions recorded yet.</p>
            ) : (
              <div className="table-wrap">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Time</th>
                      <th>Action</th>
                      <th>Target</th>
                    </tr>
                  </thead>
                  <tbody>
                    {logs.map((l) => (
                      <tr key={l.id}>
                        <td>{new Date(l.created_at).toLocaleString()}</td>
                        <td><code>{l.action}</code></td>
                        <td>{l.target_type}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}
    </AdminShell>
  );
}
