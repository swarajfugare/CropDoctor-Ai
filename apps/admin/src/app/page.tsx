"use client";

import { useEffect, useState } from "react";
import { AdminShell } from "@/components/AdminShell";
import { AdminOverview, fetchAdminOverview } from "@/lib/adminApi";

export default function DashboardPage() {
  const [data, setData] = useState<AdminOverview | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchAdminOverview()
      .then(setData)
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load overview."));
  }, []);

  return (
    <AdminShell>
      <h1 style={{ marginTop: 0 }}>Dashboard Overview</h1>
      <p style={{ color: "var(--muted)" }}>
        Live totals directly from Supabase PostgreSQL. No mock or fabricated metrics.
      </p>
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
          <div className="card" style={{ marginTop: 16 }}>
            <h3>AI Inference Status</h3>
            <p style={{ margin: 0 }}>
              {data.ai_model_ready
                ? `Model loaded: ${data.model_version ?? "ready"} (note: baseline not yet field-validated)`
                : "No trained model weights currently loaded."}
            </p>
          </div>
        </>
      )}
    </AdminShell>
  );
}
