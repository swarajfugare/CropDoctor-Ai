"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";
import { AdminShell } from "@/components/AdminShell";
import { fetchAdminScans } from "@/lib/adminApi";
import { useAdminQuery } from "@/lib/useAdminQuery";

const PAGE_SIZE = 20;

function statusBadge(status: string): string {
  if (status === "reviewed") return "badge-active";
  if (status === "flagged") return "badge-inactive";
  return "badge-neutral";
}

export default function ScansPage() {
  const [reviewStatus, setReviewStatus] = useState("");
  const [cropInput, setCropInput] = useState("");
  const [issueInput, setIssueInput] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [filters, setFilters] = useState({
    review_status: "",
    crop_name: "",
    predicted_issue: "",
    date_from: "",
    date_to: "",
  });
  const [offset, setOffset] = useState(0);

  const { data, isLoading: loading, error } = useAdminQuery(
    `admin:scans:${filters.review_status}:${filters.crop_name}:${filters.predicted_issue}:${filters.date_from}:${filters.date_to}:${offset}`,
    () =>
      fetchAdminScans({
        review_status: filters.review_status || undefined,
        crop_name: filters.crop_name || undefined,
        predicted_issue: filters.predicted_issue || undefined,
        date_from: filters.date_from || undefined,
        date_to: filters.date_to || undefined,
        limit: PAGE_SIZE,
        offset,
      }),
    { staleTimeMs: 45_000, gcTimeMs: 300_000 },
  );

  function applyFilters(e: FormEvent) {
    e.preventDefault();
    setOffset(0);
    setFilters({
      review_status: reviewStatus,
      crop_name: cropInput,
      predicted_issue: issueInput,
      date_from: dateFrom,
      date_to: dateTo,
    });
  }

  function clearFilters() {
    setReviewStatus("");
    setCropInput("");
    setIssueInput("");
    setDateFrom("");
    setDateTo("");
    setOffset(0);
    setFilters({ review_status: "", crop_name: "", predicted_issue: "", date_from: "", date_to: "" });
  }

  const total = data?.total ?? 0;
  const start = total === 0 ? 0 : offset + 1;
  const end = Math.min(offset + PAGE_SIZE, total);

  return (
    <AdminShell>
      <div style={{ marginBottom: 14 }}>
        <h1 style={{ margin: "0 0 6px" }}>Scan Review Center</h1>
        <p className="muted" style={{ margin: 0 }}>
          Current model: <code>mobilenetv3-small-v1</code> (PlantVillage held-out: 98.71%, PlantDoc
          field test: <strong>32.75%</strong>). AI predictions are screening outputs only — never
          confirmed diagnoses without human review.
        </p>
      </div>

      <form className="toolbar" onSubmit={applyFilters}>
        <select
          className="select"
          value={reviewStatus}
          onChange={(e) => setReviewStatus(e.target.value)}
          aria-label="Review status filter"
        >
          <option value="">All review statuses</option>
          <option value="unreviewed">Unreviewed</option>
          <option value="pending_review">Pending review</option>
          <option value="reviewed">Reviewed</option>
          <option value="flagged">Flagged</option>
          <option value="dismissed">Dismissed</option>
        </select>
        <input
          className="input"
          placeholder="Crop name…"
          value={cropInput}
          onChange={(e) => setCropInput(e.target.value)}
          style={{ maxWidth: 160 }}
        />
        <input
          className="input"
          placeholder="Predicted disease…"
          value={issueInput}
          onChange={(e) => setIssueInput(e.target.value)}
          style={{ maxWidth: 200 }}
        />
        <input
          className="input"
          type="date"
          value={dateFrom}
          onChange={(e) => setDateFrom(e.target.value)}
          aria-label="From date"
          style={{ maxWidth: 160 }}
        />
        <input
          className="input"
          type="date"
          value={dateTo}
          onChange={(e) => setDateTo(e.target.value)}
          aria-label="To date"
          style={{ maxWidth: 160 }}
        />
        <button className="btn" type="submit">
          Apply
        </button>
        <button className="btn-outline" type="button" onClick={clearFilters}>
          Clear
        </button>
      </form>

      {error && <div className="error">{error}</div>}

      <div className="card">
        {loading ? (
          <div>
            <div className="skeleton" style={{ width: "45%" }} />
            <div className="skeleton" style={{ width: "90%" }} />
            <div className="skeleton" style={{ width: "80%" }} />
          </div>
        ) : !data || data.items.length === 0 ? (
          <p className="muted" style={{ margin: 0 }}>
            No scan reports matched the selected filters.
          </p>
        ) : (
          <>
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Scan</th>
                    <th>Farmer</th>
                    <th>Crop</th>
                    <th>AI Prediction</th>
                    <th>Confidence</th>
                    <th>Model</th>
                    <th>Review Status</th>
                    <th>Date</th>
                  </tr>
                </thead>
                <tbody>
                  {data.items.map((scan) => (
                    <tr key={scan.id}>
                      <td>
                        <Link className="link-primary" href={`/scans/${scan.id}`}>
                          {scan.id.slice(0, 8)}…
                        </Link>
                      </td>
                      <td>
                        <Link className="link-primary" href={`/farmers/${scan.owner_id}`}>
                          {scan.owner_name ?? scan.owner_id.slice(0, 8)}
                        </Link>
                      </td>
                      <td>{scan.crop_name ?? "—"}</td>
                      <td>{scan.predicted_issue}</td>
                      <td>
                        {scan.confidence != null
                          ? `${(Number(scan.confidence) * 100).toFixed(1)}%`
                          : "—"}
                        {scan.is_low_confidence && (
                          <span className="badge badge-inactive" style={{ marginLeft: 6 }}>
                            Low
                          </span>
                        )}
                      </td>
                      <td>
                        <code>{scan.model_version}</code>
                      </td>
                      <td>
                        <span className={`badge ${statusBadge(scan.review_status)}`}>
                          {scan.review_status}
                        </span>
                      </td>
                      <td>{new Date(scan.created_at).toLocaleDateString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="pagination">
              <span className="muted">
                Showing {start}–{end} of {total} scans
              </span>
              <div style={{ display: "flex", gap: 8 }}>
                <button
                  className="btn-outline"
                  type="button"
                  disabled={offset === 0}
                  onClick={() => setOffset((prev) => Math.max(0, prev - PAGE_SIZE))}
                >
                  Previous
                </button>
                <button
                  className="btn-outline"
                  type="button"
                  disabled={offset + PAGE_SIZE >= total}
                  onClick={() => setOffset((prev) => prev + PAGE_SIZE)}
                >
                  Next
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </AdminShell>
  );
}
