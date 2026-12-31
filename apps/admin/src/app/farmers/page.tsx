"use client";

import Link from "next/link";
import { FormEvent, useCallback, useEffect, useState } from "react";
import { AdminShell } from "@/components/AdminShell";
import { useToast } from "@/components/ToastProvider";
import { downloadAdminCsv, fetchFarmers, PaginatedFarmers } from "@/lib/adminApi";

const PAGE_SIZE = 20;

export default function FarmersPage() {
  const { notify } = useToast();
  const [exporting, setExporting] = useState(false);
  const [data, setData] = useState<PaginatedFarmers | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [searchInput, setSearchInput] = useState("");
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "inactive">("all");
  const [offset, setOffset] = useState(0);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchFarmers({
        q: query || undefined,
        is_active: statusFilter === "all" ? undefined : statusFilter === "active",
        limit: PAGE_SIZE,
        offset,
      });
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load farmers.");
    } finally {
      setLoading(false);
    }
  }, [query, statusFilter, offset]);

  useEffect(() => {
    void load();
  }, [load]);

  function onSearchSubmit(e: FormEvent) {
    e.preventDefault();
    setOffset(0);
    setQuery(searchInput);
  }

  const total = data?.total ?? 0;
  const pageStart = total === 0 ? 0 : offset + 1;
  const pageEnd = Math.min(offset + PAGE_SIZE, total);

  return (
    <AdminShell>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12, flexWrap: "wrap", marginBottom: 16 }}>
        <div>
          <h1 style={{ margin: "0 0 6px" }}>Farmers</h1>
          <p className="muted" style={{ margin: 0 }}>
            Farmer directory from <code>public.profiles</code>. Click a farmer to view details or manage account status.
          </p>
        </div>
        <button
          type="button"
          className="btn-outline btn-sm"
          disabled={exporting}
          onClick={async () => {
            setExporting(true);
            try {
              await downloadAdminCsv("farmers", "cropdoctor-farmers.csv");
              notify("Exported farmers CSV.", "success");
            } catch (err) {
              notify(err instanceof Error ? err.message : "CSV export failed.", "error");
            } finally {
              setExporting(false);
            }
          }}
        >
          {exporting ? "Exporting…" : "Export CSV"}
        </button>
      </div>

      <form className="toolbar" onSubmit={onSearchSubmit}>
        <input
          className="input"
          type="search"
          placeholder="Search name, phone, district, or state…"
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
          aria-label="Search farmers"
        />
        <select
          className="select"
          value={statusFilter}
          onChange={(e) => {
            setOffset(0);
            setStatusFilter(e.target.value as "all" | "active" | "inactive");
          }}
          aria-label="Filter by account status"
        >
          <option value="all">All statuses</option>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
        </select>
        <button className="btn" type="submit">
          Search
        </button>
        {(query || statusFilter !== "all") && (
          <button
            className="btn-outline"
            type="button"
            onClick={() => {
              setSearchInput("");
              setQuery("");
              setStatusFilter("all");
              setOffset(0);
            }}
          >
            Clear
          </button>
        )}
      </form>

      {error && <div className="error">{error}</div>}

      <div className="card">
        {loading ? (
          <div>
            <div className="skeleton" style={{ width: "45%" }} />
            <div className="skeleton" style={{ width: "92%" }} />
            <div className="skeleton" style={{ width: "86%" }} />
            <div className="skeleton" style={{ width: "78%" }} />
          </div>
        ) : !data || data.items.length === 0 ? (
          <p className="muted" style={{ margin: 0 }}>
            No farmer profiles matched your current filters.
          </p>
        ) : (
          <>
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Farmer</th>
                    <th>Phone</th>
                    <th>Location</th>
                    <th>Language</th>
                    <th>Farms</th>
                    <th>Scans</th>
                    <th>Status</th>
                    <th>Registered</th>
                  </tr>
                </thead>
                <tbody>
                  {data.items.map((farmer) => (
                    <tr key={farmer.id}>
                      <td>
                        <Link className="link-primary" href={`/farmers/${farmer.id}`}>
                          {farmer.full_name}
                        </Link>
                      </td>
                      <td>{farmer.phone ?? "—"}</td>
                      <td>
                        {[farmer.district, farmer.state].filter(Boolean).join(", ") || "—"}
                      </td>
                      <td>{farmer.preferred_language.toUpperCase()}</td>
                      <td>{farmer.farm_count}</td>
                      <td>{farmer.scan_count}</td>
                      <td>
                        <span
                          className={`badge ${farmer.is_active ? "badge-active" : "badge-inactive"}`}
                        >
                          {farmer.is_active ? "Active" : "Inactive"}
                        </span>
                      </td>
                      <td>{new Date(farmer.created_at).toLocaleDateString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="pagination">
              <span className="muted">
                Showing {pageStart}–{pageEnd} of {total} farmers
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
