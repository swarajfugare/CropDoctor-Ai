"use client";

import Link from "next/link";
import { FormEvent, useCallback, useEffect, useState } from "react";
import { AdminShell } from "@/components/AdminShell";
import {
  AdvisoryStatus,
  fetchAdminAdvisories,
  LanguageCode,
  PaginatedAdvisories,
} from "@/lib/adminApi";

const PAGE_SIZE = 20;

function statusBadge(status: AdvisoryStatus): string {
  if (status === "approved") return "badge-active";
  if (status === "archived") return "badge-inactive";
  return "badge-neutral";
}

export default function AdvisoriesPage() {
  const [data, setData] = useState<PaginatedAdvisories | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [language, setLanguage] = useState<"" | LanguageCode>("");
  const [reviewStatus, setReviewStatus] = useState<"" | AdvisoryStatus>("");
  const [cropInput, setCropInput] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [filters, setFilters] = useState({ crop_name: "", q: "" });
  const [offset, setOffset] = useState(0);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchAdminAdvisories({
        language: language || undefined,
        review_status: reviewStatus || undefined,
        crop_name: filters.crop_name || undefined,
        q: filters.q || undefined,
        limit: PAGE_SIZE,
        offset,
      });
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load advisories.");
    } finally {
      setLoading(false);
    }
  }, [language, reviewStatus, filters, offset]);

  useEffect(() => {
    void load();
  }, [load]);

  function onSearch(e: FormEvent) {
    e.preventDefault();
    setOffset(0);
    setFilters({ crop_name: cropInput, q: searchInput });
  }

  const total = data?.total ?? 0;
  const start = total === 0 ? 0 : offset + 1;
  const end = Math.min(offset + PAGE_SIZE, total);

  return (
    <AdminShell>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-start",
          flexWrap: "wrap",
          gap: 12,
          marginBottom: 16,
        }}
      >
        <div>
          <h1 style={{ margin: "0 0 6px" }}>Advisory Management</h1>
          <p className="muted" style={{ margin: 0 }}>
            Workflow: Draft → Under Review → Approved → Archived. Farmers only see{" "}
            <code>approved</code> advisories linked to a <code>published</code> disease entry.
          </p>
        </div>
        <Link className="btn" href="/advisories/new" style={{ textDecoration: "none" }}>
          + New Advisory
        </Link>
      </div>

      <form className="toolbar" onSubmit={onSearch}>
        <input
          className="input"
          type="search"
          placeholder="Search title, guidance, or region…"
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
        />
        <input
          className="input"
          placeholder="Crop…"
          value={cropInput}
          onChange={(e) => setCropInput(e.target.value)}
          style={{ maxWidth: 150 }}
        />
        <select
          className="select"
          value={language}
          onChange={(e) => {
            setOffset(0);
            setLanguage(e.target.value as "" | LanguageCode);
          }}
        >
          <option value="">All languages</option>
          <option value="en">English (EN)</option>
          <option value="hi">Hindi (HI)</option>
          <option value="mr">Marathi (MR)</option>
        </select>
        <select
          className="select"
          value={reviewStatus}
          onChange={(e) => {
            setOffset(0);
            setReviewStatus(e.target.value as "" | AdvisoryStatus);
          }}
        >
          <option value="">All statuses</option>
          <option value="draft">Draft</option>
          <option value="under_review">Under Review</option>
          <option value="approved">Approved</option>
          <option value="archived">Archived</option>
        </select>
        <button className="btn" type="submit">
          Apply
        </button>
      </form>

      {error && <div className="error">{error}</div>}

      <div className="card">
        {loading ? (
          <div>
            <div className="skeleton" style={{ width: "45%" }} />
            <div className="skeleton" style={{ width: "90%" }} />
          </div>
        ) : !data || data.items.length === 0 ? (
          <p className="muted" style={{ margin: 0 }}>
            No advisory records found. Create a draft advisory linked to a disease entry to start.
          </p>
        ) : (
          <>
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Title</th>
                    <th>Crop / Disease</th>
                    <th>Language</th>
                    <th>Status</th>
                    <th>Farmer Visible</th>
                    <th>Updated</th>
                  </tr>
                </thead>
                <tbody>
                  {data.items.map((item) => (
                    <tr key={item.id}>
                      <td>
                        <Link className="link-primary" href={`/advisories/${item.id}`}>
                          {item.title}
                        </Link>
                      </td>
                      <td>
                        {item.crop_name ?? "—"} / {item.disease_name ?? "—"}
                      </td>
                      <td>{item.language.toUpperCase()}</td>
                      <td>
                        <span className={`badge ${statusBadge(item.review_status)}`}>
                          {item.review_status}
                        </span>
                      </td>
                      <td>
                        <span
                          className={`badge ${
                            item.is_visible_to_farmers ? "badge-active" : "badge-neutral"
                          }`}
                        >
                          {item.is_visible_to_farmers ? "Live" : "Hidden"}
                        </span>
                      </td>
                      <td>{new Date(item.updated_at).toLocaleDateString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="pagination">
              <span className="muted">
                Showing {start}–{end} of {total} advisories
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
