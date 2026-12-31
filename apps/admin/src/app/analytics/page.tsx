"use client";

import { useEffect, useState } from "react";
import { AdminShell } from "@/components/AdminShell";
import { DailyBarChart, HorizontalDistribution } from "@/components/SvgCharts";
import { useToast } from "@/components/ToastProvider";
import {
  AdminAiMonitoring,
  AdminAnalytics,
  AdminLifecycleAnalytics,
  downloadAdminCsv,
  fetchAdminAiMonitoring,
  fetchAdminAnalytics,
  fetchAdminLifecycleAnalytics,
} from "@/lib/adminApi";

function isoDaysAgo(days: number): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() - days);
  return d.toISOString().slice(0, 10);
}

export default function AnalyticsPage() {
  const { notify } = useToast();
  const [dateFrom, setDateFrom] = useState(isoDaysAgo(30));
  const [dateTo, setDateTo] = useState(isoDaysAgo(0));
  const [data, setData] = useState<AdminAnalytics | null>(null);
  const [aiMon, setAiMon] = useState<AdminAiMonitoring | null>(null);
  const [lifecycle, setLifecycle] = useState<AdminLifecycleAnalytics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [exporting, setExporting] = useState<string | null>(null);

  async function load(from?: string, to?: string) {
    setLoading(true);
    setError(null);
    try {
      const [res, mon, lc] = await Promise.all([
        fetchAdminAnalytics({
          date_from: from || undefined,
          date_to: to || undefined,
        }),
        fetchAdminAiMonitoring(),
        fetchAdminLifecycleAnalytics(),
      ]);
      setData(res);
      setAiMon(mon);
      setLifecycle(lc);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load analytics.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load(dateFrom, dateTo);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function applyPreset(days: number | null) {
    if (days === null) {
      setDateFrom("");
      setDateTo("");
      load("", "");
      return;
    }
    const from = isoDaysAgo(days);
    const to = isoDaysAgo(0);
    setDateFrom(from);
    setDateTo(to);
    load(from, to);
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

  return (
    <AdminShell>
      <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 12 }}>
        <div>
          <h1 style={{ marginTop: 0, marginBottom: 4 }}>Platform Analytics & Exports</h1>
          <p className="muted" style={{ marginTop: 0 }}>
            Real-time aggregations from Supabase with CSV export.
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

      <div className="card" style={{ marginBottom: 16 }}>
        <div className="toolbar" style={{ marginBottom: 0 }}>
          <button type="button" className="btn-outline btn-sm" onClick={() => applyPreset(7)}>
            Last 7d
          </button>
          <button type="button" className="btn-outline btn-sm" onClick={() => applyPreset(30)}>
            Last 30d
          </button>
          <button type="button" className="btn-outline btn-sm" onClick={() => applyPreset(90)}>
            Last 90d
          </button>
          <button type="button" className="btn-outline btn-sm" onClick={() => applyPreset(null)}>
            All Time
          </button>
          <input
            type="date"
            className="select"
            aria-label="Date from"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
          />
          <input
            type="date"
            className="select"
            aria-label="Date to"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
          />
          <button type="button" className="btn btn-sm" onClick={() => load(dateFrom, dateTo)}>
            Apply Range
          </button>
        </div>
      </div>

      {error && <div className="error">{error}</div>}
      {loading && <div className="card">Loading analytics…</div>}

      {!loading && data && (
        <>
          <div className="grid">
            <div className="card"><h3>New Farmers</h3><div className="metric">{data.summary.new_farmers}</div></div>
            <div className="card"><h3>New Farms</h3><div className="metric">{data.summary.new_farms}</div></div>
            <div className="card"><h3>Scans in Range</h3><div className="metric">{data.summary.scans_in_range}</div></div>
            <div className="card"><h3>Pending Reviews</h3><div className="metric">{data.summary.pending_reviews_in_range}</div></div>
            <div className="card"><h3>Reviewed Scans</h3><div className="metric">{data.summary.reviewed_scans_in_range}</div></div>
            <div className="card"><h3>Low-Confidence Scans</h3><div className="metric">{data.summary.low_confidence_scans_in_range}</div></div>
          </div>

          <div className="grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))" }}>
            <div className="card">
              <h3>Scans by Day</h3>
              <DailyBarChart data={data.scans_by_day} />
            </div>
            <div className="card">
              <h3>Top Predicted Issues</h3>
              <HorizontalDistribution
                items={data.top_predicted_issues.map((i) => ({ label: i.issue, count: i.count }))}
              />
            </div>
            <div className="card">
              <h3>Top Registered Crops</h3>
              <HorizontalDistribution
                items={data.top_crops.map((c) => ({ label: c.crop_name, count: c.count }))}
              />
            </div>
            <div className="card">
              <h3>Farmers by Language</h3>
              <HorizontalDistribution
                items={data.farmers_by_language.map((l) => ({ label: l.language, count: l.count }))}
              />
            </div>
            <div className="card">
              <h3>Farms by State</h3>
              <HorizontalDistribution
                items={data.farms_by_state.map((s) => ({ label: s.state, count: s.count }))}
              />
            </div>
            <div className="card">
              <h3>Review Status Breakdown</h3>
              <HorizontalDistribution
                items={data.scans_by_review_status.map((s) => ({ label: s.status, count: s.count }))}
              />
            </div>
          </div>

          {aiMon && (
            <div className="card" style={{ marginTop: 16 }}>
              <h2 style={{ marginTop: 0, fontSize: "1.1rem" }}>AI Inference Monitoring</h2>
              <div className="grid">
                <div><h3>Scans (24h / 7d)</h3><div className="metric">{aiMon.scans_last_24h} / {aiMon.scans_last_7d}</div></div>
                <div><h3>Low-Confidence Rate</h3><div className="metric">{aiMon.low_confidence_rate_pct}%</div></div>
                <div><h3>Provider Status</h3><div className="metric">{aiMon.provider.reachable ? "Online" : "Offline"}</div></div>
                <div><h3>Provider Latency</h3><div className="metric">{aiMon.provider.latency_ms !== null ? `${aiMon.provider.latency_ms}ms` : "—"}</div></div>
              </div>
              <p className="muted" style={{ marginTop: 12, marginBottom: 0 }}>
                Active model: <code>{aiMon.provider.model ?? "—"}</code> | Models recorded:{" "}
                {aiMon.models_in_use.map((m) => `${m.model_version} (${m.count})`).join(", ") || "None"}
              </p>
            </div>
          )}

          {lifecycle && (
            <div className="card" style={{ marginTop: 16 }}>
              <h2 style={{ marginTop: 0, fontSize: "1.1rem" }}>Farm Lifecycle &amp; Financial Totals</h2>
              <div className="grid">
                <div><h3>Active Crops</h3><div className="metric">{lifecycle.active_crops}</div></div>
                <div><h3>Harvested Crops</h3><div className="metric">{lifecycle.harvested_crops}</div></div>
                <div><h3>Logged Activities</h3><div className="metric">{lifecycle.total_activities}</div></div>
                <div><h3>Platform Income / Expenses</h3><div className="metric">{lifecycle.total_platform_income} / {lifecycle.total_platform_expenses}</div></div>
              </div>
              <div className="grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", marginTop: 14 }}>
                <div>
                  <h3>Activities by Type</h3>
                  <HorizontalDistribution
                    items={lifecycle.activities_by_type.map((a) => ({ label: a.activity_type, count: a.count }))}
                  />
                </div>
                <div>
                  <h3>Crops by Growth Stage</h3>
                  <HorizontalDistribution
                    items={lifecycle.crops_by_stage.map((s) => ({ label: s.stage, count: s.count }))}
                  />
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </AdminShell>
  );
}
