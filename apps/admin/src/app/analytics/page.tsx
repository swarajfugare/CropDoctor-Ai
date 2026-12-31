"use client";

import Link from "next/link";
import { useState } from "react";
import { useAdminAuth } from "@/components/AdminAuthProvider";
import { AdminShell } from "@/components/AdminShell";
import { SkeletonGridCards } from "@/components/AdminSkeletons";
import { DailyBarChart, DonutChart, HorizontalDistribution, LineTrendChart } from "@/components/SvgCharts";
import { useToast } from "@/components/ToastProvider";
import { useAdminQuery } from "@/lib/useAdminQuery";
import {
  downloadAdminCsv,
  fetchAdminAiMonitoring,
  fetchAdminAnalytics,
  fetchAdminBlogs,
  fetchAdminLifecycleAnalytics,
  fetchAdminOverview,
  fetchAdminScans,
  fetchAuditLogs,
  fetchFarmers,
  listAdminContactMessages,
} from "@/lib/adminApi";

function isoDaysAgo(days: number): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() - days);
  return d.toISOString().slice(0, 10);
}

function getGreeting(): string {
  const h = new Date().getHours();
  if (h < 12) return "Good Morning";
  if (h < 17) return "Good Afternoon";
  return "Good Evening";
}

export default function AnalyticsPage() {
  const { notify } = useToast();
  const { admin } = useAdminAuth();
  const [dateFrom, setDateFrom] = useState(isoDaysAgo(30));
  const [dateTo, setDateTo] = useState(isoDaysAgo(0));
  const [exporting, setExporting] = useState<string | null>(null);

  const overviewQuery = useAdminQuery("admin:overview", () => fetchAdminOverview(), { staleTimeMs: 45_000 });
  const analyticsQuery = useAdminQuery(
    `admin:analytics:${dateFrom}:${dateTo}`,
    () =>
      fetchAdminAnalytics({
        date_from: dateFrom || undefined,
        date_to: dateTo || undefined,
      }),
    { staleTimeMs: 45_000 },
  );
  const aiMonQuery = useAdminQuery("admin:ai-monitoring", () => fetchAdminAiMonitoring(), { staleTimeMs: 45_000 });
  const lifecycleQuery = useAdminQuery("admin:lifecycle-analytics", () => fetchAdminLifecycleAnalytics(), { staleTimeMs: 45_000 });
  const blogsCountQuery = useAdminQuery("admin:blogs-published-count", () => fetchAdminBlogs({ status: "published", limit: 1 }), { staleTimeMs: 45_000 });
  const unreadContactsQuery = useAdminQuery("admin:unread-contacts-count", () => listAdminContactMessages({ is_read: "false", limit: 1 }), { staleTimeMs: 30_000 });
  const recentFarmersQuery = useAdminQuery("admin:recent-farmers", () => fetchFarmers({ limit: 5, offset: 0 }), { staleTimeMs: 45_000 });
  const recentScansQuery = useAdminQuery("admin:recent-scans", () => fetchAdminScans({ limit: 5, offset: 0 }), { staleTimeMs: 45_000 });
  const recentContactsQuery = useAdminQuery("admin:recent-contacts", () => listAdminContactMessages({ limit: 5, offset: 0 }), { staleTimeMs: 30_000 });
  const recentLogsQuery = useAdminQuery("admin:recent-logs", () => fetchAuditLogs({ limit: 6 }), { staleTimeMs: 45_000 });

  const overview = overviewQuery.data;
  const data = analyticsQuery.data;
  const aiMon = aiMonQuery.data;
  const lifecycle = lifecycleQuery.data;
  const loading = overviewQuery.isLoading || analyticsQuery.isLoading;
  const error = overviewQuery.error ?? analyticsQuery.error;

  function applyPreset(days: number | null) {
    if (days === null) {
      setDateFrom("");
      setDateTo("");
      return;
    }
    setDateFrom(isoDaysAgo(days));
    setDateTo(isoDaysAgo(0));
  }

  async function handleExport(kind: "farmers" | "farms" | "scans") {
    setExporting(kind);
    try {
      await downloadAdminCsv(kind, `cropdoctor-${kind}-${isoDaysAgo(0)}.csv`);
      notify(`Exported ${kind} CSV.`, "success");
    } catch (err) {
      notify(err instanceof Error ? err.message : "CSV export failed.", "error");
    } finally {
      setExporting(null);
    }
  }

  const todayFormatted = new Date().toLocaleDateString(undefined, {
    weekday: "long",
    year: "numeric",
    month: "short",
    day: "numeric",
  });

  return (
    <AdminShell>
      {/* WELCOME HEADER */}
      <div className="page-header">
        <div>
          <span className="pill" style={{ marginBottom: 8 }}>{todayFormatted}</span>
          <h1>{getGreeting()}, {admin?.full_name ?? "Super Admin"}</h1>
          <p className="muted" style={{ margin: 0 }}>
            Live overview of farmers, crop scans, knowledge publishing, and enquiries across CropDoctor AI.
          </p>
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button
            type="button"
            className="btn-outline btn-sm"
            disabled={exporting !== null}
            onClick={() => handleExport("farmers")}
          >
            {exporting === "farmers" ? "Exporting…" : "Export Farmers CSV"}
          </button>
          <button
            type="button"
            className="btn-outline btn-sm"
            disabled={exporting !== null}
            onClick={() => handleExport("farms")}
          >
            {exporting === "farms" ? "Exporting…" : "Export Farms CSV"}
          </button>
          <button
            type="button"
            className="btn-outline btn-sm"
            disabled={exporting !== null}
            onClick={() => handleExport("scans")}
          >
            {exporting === "scans" ? "Exporting…" : "Export Scans CSV"}
          </button>
        </div>
      </div>

      {error && <div className="card" style={{ color: "var(--danger)", marginBottom: 16 }}>{error}</div>}
      {loading && !overview && <SkeletonGridCards count={8} />}

      {/* 8 REAL KPI CARDS */}
      {overview && (
        <div className="kpi-grid" style={{ marginBottom: 20 }}>
          <div className="kpi-card">
            <div className="kpi-head">
              <span className="kpi-label">Total Farmers</span>
              <span className="kpi-icon">F</span>
            </div>
            <div className="metric">{overview.total_farmers}</div>
          </div>
          <div className="kpi-card">
            <div className="kpi-head">
              <span className="kpi-label">Total Farms</span>
              <span className="kpi-icon">FM</span>
            </div>
            <div className="metric">{overview.total_farms}</div>
          </div>
          <div className="kpi-card">
            <div className="kpi-head">
              <span className="kpi-label">Total Plots</span>
              <span className="kpi-icon">PL</span>
            </div>
            <div className="metric">{overview.total_plots}</div>
          </div>
          <div className="kpi-card">
            <div className="kpi-head">
              <span className="kpi-label">Active Crops</span>
              <span className="kpi-icon">CR</span>
            </div>
            <div className="metric">{lifecycle?.active_crops ?? overview.total_crops}</div>
          </div>
          <div className="kpi-card">
            <div className="kpi-head">
              <span className="kpi-label">Total Scan Reports</span>
              <span className="kpi-icon">SC</span>
            </div>
            <div className="metric">{overview.total_scans}</div>
          </div>
          <div className="kpi-card">
            <div className="kpi-head">
              <span className="kpi-label">Published Blogs</span>
              <span className="kpi-icon">BL</span>
            </div>
            <div className="metric">{blogsCountQuery.data?.total ?? 0}</div>
          </div>
          <div className="kpi-card">
            <div className="kpi-head">
              <span className="kpi-label">Approved Advisories</span>
              <span className="kpi-icon">AD</span>
            </div>
            <div className="metric">{overview.approved_advisories}</div>
          </div>
          <div className="kpi-card">
            <div className="kpi-head">
              <span className="kpi-label">Unread Contact Messages</span>
              <span className="kpi-icon">CM</span>
            </div>
            <div className="metric">{unreadContactsQuery.data?.total ?? 0}</div>
          </div>
        </div>
      )}

      {/* QUICK ACTIONS */}
      <div className="card" style={{ marginBottom: 20 }}>
        <h2 style={{ margin: "0 0 12px", fontSize: "1.02rem" }}>Quick Actions</h2>
        <div className="quick-actions-grid">
          <Link href="/content/new" className="quick-action">+ Publish Blog</Link>
          <Link href="/advisories/new" className="quick-action">+ Create Advisory</Link>
          <Link href="/diseases/new" className="quick-action">+ Add Disease Knowledge</Link>
          <Link href="/announcements" className="quick-action">+ Create Announcement</Link>
          <Link href="/contact-messages" className="quick-action">View Contact Messages</Link>
          <Link href="/scans" className="quick-action">Review Scan Reports</Link>
        </div>
      </div>

      {/* ANALYTICS FILTER BAR */}
      <div className="card" style={{ marginBottom: 18 }}>
        <div className="toolbar" style={{ marginBottom: 0 }}>
          <button type="button" className="btn-outline btn-sm" onClick={() => applyPreset(7)}>Last 7d</button>
          <button type="button" className="btn-outline btn-sm" onClick={() => applyPreset(30)}>Last 30d</button>
          <button type="button" className="btn-outline btn-sm" onClick={() => applyPreset(90)}>Last 90d</button>
          <button type="button" className="btn-outline btn-sm" onClick={() => applyPreset(null)}>All Time</button>
          <input
            type="date"
            className="select"
            style={{ width: 160 }}
            aria-label="Date from"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
          />
          <input
            type="date"
            className="select"
            style={{ width: 160 }}
            aria-label="Date to"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
          />
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => {
              void overviewQuery.refetch(true);
              void analyticsQuery.refetch(true);
              void aiMonQuery.refetch(true);
              void lifecycleQuery.refetch(true);
              void unreadContactsQuery.refetch(true);
            }}
          >
            Refresh Data
          </button>
        </div>
      </div>

      {/* CHARTS */}
      {data && (
        <div className="grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(330px, 1fr))", marginTop: 0 }}>
          <div className="card">
            <h3 style={{ marginBottom: 12 }}>Scan Activity Trend</h3>
            <LineTrendChart data={data.scans_by_day} seriesLabel="Scans" />
          </div>
          <div className="card">
            <h3 style={{ marginBottom: 12 }}>Farmer Registration Trend</h3>
            <LineTrendChart data={data.farmers_by_day ?? []} seriesLabel="Farmers" emptyLabel="No farmer registrations in this range." />
          </div>
          <div className="card">
            <h3 style={{ marginBottom: 12 }}>Scans by Day</h3>
            <DailyBarChart data={data.scans_by_day} />
          </div>
          <div className="card">
            <h3 style={{ marginBottom: 12 }}>Review Status Breakdown</h3>
            <DonutChart
              items={data.scans_by_review_status.map((s) => ({ label: s.status, count: s.count }))}
            />
          </div>
          <div className="card">
            <h3 style={{ marginBottom: 12 }}>AI Confidence Distribution</h3>
            <DonutChart
              items={(data.scans_by_confidence ?? []).map((c) => ({ label: c.bucket, count: c.count }))}
              emptyLabel="No confidence data recorded."
            />
          </div>
          <div className="card">
            <h3 style={{ marginBottom: 12 }}>Monthly Expenses (INR)</h3>
            <HorizontalDistribution
              items={(data.expenses_by_month ?? []).map((e) => ({ label: e.month, count: e.total_inr }))}
              emptyLabel="No expenses recorded in this range."
            />
          </div>
          <div className="card">
            <h3 style={{ marginBottom: 12 }}>Top Predicted Issues</h3>
            <HorizontalDistribution
              items={data.top_predicted_issues.map((i) => ({ label: i.issue, count: i.count }))}
            />
          </div>
          <div className="card">
            <h3 style={{ marginBottom: 12 }}>Top Registered Crops</h3>
            <HorizontalDistribution
              items={data.top_crops.map((c) => ({ label: c.crop_name, count: c.count }))}
            />
          </div>
          <div className="card">
            <h3 style={{ marginBottom: 12 }}>Farmers by Language</h3>
            <HorizontalDistribution
              items={data.farmers_by_language.map((l) => ({ label: l.language.toUpperCase(), count: l.count }))}
            />
          </div>
          <div className="card">
            <h3 style={{ marginBottom: 12 }}>Farms by State</h3>
            <HorizontalDistribution
              items={data.farms_by_state.map((s) => ({ label: s.state, count: s.count }))}
            />
          </div>
        </div>
      )}

      {/* AI MONITORING & LIFECYCLE */}
      {(aiMon || lifecycle) && (
        <div className="grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(340px, 1fr))", marginTop: 18 }}>
          {aiMon && (
            <div className="card">
              <h2 style={{ marginTop: 0, fontSize: "1.05rem" }}>AI Inference Monitoring</h2>
              <div className="grid" style={{ marginTop: 10 }}>
                <div><h3>Scans (24h / 7d)</h3><div className="metric" style={{ fontSize: "1.45rem" }}>{aiMon.scans_last_24h} / {aiMon.scans_last_7d}</div></div>
                <div><h3>Low-Confidence</h3><div className="metric" style={{ fontSize: "1.45rem" }}>{aiMon.low_confidence_rate_pct}%</div></div>
                <div><h3>Provider</h3><div className="metric" style={{ fontSize: "1.45rem" }}>{aiMon.provider.reachable ? "Online" : "Offline"}</div></div>
              </div>
              <p className="muted" style={{ marginTop: 12, marginBottom: 0 }}>
                Active model: <code>{aiMon.provider.model ?? "—"}</code>
              </p>
            </div>
          )}
          {lifecycle && (
            <div className="card">
              <h2 style={{ marginTop: 0, fontSize: "1.05rem" }}>Farm Lifecycle &amp; Financials</h2>
              <div className="grid" style={{ marginTop: 10 }}>
                <div><h3>Active / Harvested</h3><div className="metric" style={{ fontSize: "1.45rem" }}>{lifecycle.active_crops} / {lifecycle.harvested_crops}</div></div>
                <div><h3>Logged Activities</h3><div className="metric" style={{ fontSize: "1.45rem" }}>{lifecycle.total_activities}</div></div>
                <div><h3>Expenses ({lifecycle.currency})</h3><div className="metric" style={{ fontSize: "1.45rem" }}>{lifecycle.total_platform_expenses}</div></div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* RECENT TABLES & ACTIVITY */}
      <div className="grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(360px, 1fr))", marginTop: 18 }}>
        <div className="card">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
            <h2 style={{ margin: 0, fontSize: "1.05rem" }}>Recent Farmers</h2>
            <Link href="/farmers" className="btn-outline btn-sm">View All</Link>
          </div>
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr><th>Name</th><th>District</th><th>Language</th></tr>
              </thead>
              <tbody>
                {(recentFarmersQuery.data?.items ?? []).map((f) => (
                  <tr key={f.id}>
                    <td><Link href={`/farmers/${f.id}`} style={{ fontWeight: 700, color: "var(--primary)" }}>{f.full_name}</Link></td>
                    <td>{f.district ?? "—"}</td>
                    <td><span className="badge badge-neutral">{f.preferred_language.toUpperCase()}</span></td>
                  </tr>
                ))}
                {(recentFarmersQuery.data?.items ?? []).length === 0 && (
                  <tr><td colSpan={3} className="muted">No farmers found.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="card">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
            <h2 style={{ margin: 0, fontSize: "1.05rem" }}>Recent Scan Reports</h2>
            <Link href="/scans" className="btn-outline btn-sm">View All</Link>
          </div>
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr><th>Issue</th><th>Crop</th><th>Status</th></tr>
              </thead>
              <tbody>
                {(recentScansQuery.data?.items ?? []).map((s) => (
                  <tr key={s.id}>
                    <td><Link href={`/scans/${s.id}`} style={{ fontWeight: 700, color: "var(--primary)" }}>{s.predicted_issue}</Link></td>
                    <td>{s.crop_name ?? "—"}</td>
                    <td><span className="badge badge-info">{s.review_status}</span></td>
                  </tr>
                ))}
                {(recentScansQuery.data?.items ?? []).length === 0 && (
                  <tr><td colSpan={3} className="muted">No scan reports found.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="card">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
            <h2 style={{ margin: 0, fontSize: "1.05rem" }}>Latest Contact Messages</h2>
            <Link href="/contact-messages" className="btn-outline btn-sm">Open Inbox</Link>
          </div>
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr><th>Sender</th><th>Subject</th><th>Status</th></tr>
              </thead>
              <tbody>
                {(recentContactsQuery.data?.items ?? []).map((m) => (
                  <tr key={m.id}>
                    <td>{m.name}</td>
                    <td>{m.subject}</td>
                    <td><span className={`badge ${m.status === "resolved" ? "badge-success" : "badge-warning"}`}>{m.status}</span></td>
                  </tr>
                ))}
                {(recentContactsQuery.data?.items ?? []).length === 0 && (
                  <tr><td colSpan={3} className="muted">No contact messages yet.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="card">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
            <h2 style={{ margin: 0, fontSize: "1.05rem" }}>Recent Admin Activity</h2>
            <Link href="/audit-logs" className="btn-outline btn-sm">Audit Logs</Link>
          </div>
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr><th>Action</th><th>Target</th><th>Time</th></tr>
              </thead>
              <tbody>
                {(recentLogsQuery.data ?? []).map((log) => (
                  <tr key={log.id}>
                    <td><span className="badge badge-neutral">{log.action}</span></td>
                    <td>{log.target_type}</td>
                    <td className="muted">{new Date(log.created_at).toLocaleDateString()}</td>
                  </tr>
                ))}
                {(recentLogsQuery.data ?? []).length === 0 && (
                  <tr><td colSpan={3} className="muted">No recent activity logs.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </AdminShell>
  );
}
