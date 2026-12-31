"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { AdminShell } from "@/components/AdminShell";
import { AdminCropListItem, fetchAdminCrops } from "@/lib/adminApi";

const PAGE_SIZE = 20;

export default function CropsPage() {
  const [searchInput, setSearchInput] = useState("");
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("");
  const [offset, setOffset] = useState(0);
  const [items, setItems] = useState<AdminCropListItem[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchAdminCrops({
        q: q || undefined,
        status: status || undefined,
        limit: PAGE_SIZE,
        offset,
      });
      setItems(res.items);
      setTotal(res.total);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load crops.");
    } finally {
      setLoading(false);
    }
  }, [q, status, offset]);

  useEffect(() => {
    load();
  }, [load]);

  function onSearchSubmit(e: React.FormEvent) {
    e.preventDefault();
    setOffset(0);
    setQ(searchInput);
  }

  return (
    <AdminShell>
      <h1 style={{ marginTop: 0 }}>Crops Directory</h1>
      <p className="muted">Read-only overview of all crops registered across farmer plots.</p>

      <form className="toolbar" onSubmit={onSearchSubmit}>
        <input
          className="input"
          placeholder="Search crop name, variety, or stage…"
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
        />
        <select
          className="select"
          aria-label="Crop status filter"
          value={status}
          onChange={(e) => {
            setOffset(0);
            setStatus(e.target.value);
          }}
        >
          <option value="">All Statuses</option>
          <option value="planned">Planned</option>
          <option value="active">Active</option>
          <option value="harvested">Harvested</option>
          <option value="archived">Archived</option>
        </select>
        <button type="submit" className="btn">Search</button>
      </form>

      {error && <div className="error">{error}</div>}
      {loading && <div className="card">Loading crops…</div>}

      {!loading && !error && (
        <div className="card">
          {items.length === 0 ? (
            <p className="muted" style={{ margin: 0 }}>No crops matched the current filters.</p>
          ) : (
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Crop</th>
                    <th>Variety</th>
                    <th>Stage</th>
                    <th>Status</th>
                    <th>Plot / Farm</th>
                    <th>Owner</th>
                    <th>Sowing Date</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((c) => (
                    <tr key={c.id}>
                      <td><strong>{c.crop_name}</strong></td>
                      <td>{c.variety ?? "—"}</td>
                      <td>{c.current_stage ?? "—"}</td>
                      <td>
                        <span className={`badge ${c.status === "active" ? "badge-active" : "badge-neutral"}`}>
                          {c.status}
                        </span>
                      </td>
                      <td>
                        {c.plot_name ?? "—"}
                        {c.farm_id && (
                          <>
                            {" "}
                            (
                            <Link href={`/farms/${c.farm_id}`} className="link-primary">
                              {c.farm_name ?? "Farm"}
                            </Link>
                            )
                          </>
                        )}
                      </td>
                      <td>
                        <Link href={`/farmers/${c.owner_id}`} className="link-primary">
                          {c.owner_name ?? c.owner_id}
                        </Link>
                      </td>
                      <td>{c.sowing_date ?? "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="pagination">
            <span className="muted">
              Showing {items.length} of {total} crops
            </span>
            <div style={{ display: "flex", gap: 8 }}>
              <button
                type="button"
                className="btn-outline btn-sm"
                disabled={offset === 0}
                onClick={() => setOffset(Math.max(0, offset - PAGE_SIZE))}
              >
                Previous
              </button>
              <button
                type="button"
                className="btn-outline btn-sm"
                disabled={offset + PAGE_SIZE >= total}
                onClick={() => setOffset(offset + PAGE_SIZE)}
              >
                Next
              </button>
            </div>
          </div>
        </div>
      )}
    </AdminShell>
  );
}
