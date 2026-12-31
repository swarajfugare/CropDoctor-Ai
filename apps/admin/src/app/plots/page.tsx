"use client";

import Link from "next/link";
import { useState } from "react";
import { AdminShell } from "@/components/AdminShell";
import { fetchAdminPlots } from "@/lib/adminApi";
import { useAdminQuery } from "@/lib/useAdminQuery";

const PAGE_SIZE = 20;

export default function PlotsPage() {
  const [searchInput, setSearchInput] = useState("");
  const [q, setQ] = useState("");
  const [soilType, setSoilType] = useState("");
  const [irrigationType, setIrrigationType] = useState("");
  const [offset, setOffset] = useState(0);

  const { data, isLoading: loading, error } = useAdminQuery(
    `admin:plots:${q}:${soilType}:${irrigationType}:${offset}`,
    () =>
      fetchAdminPlots({
        q: q || undefined,
        soil_type: soilType || undefined,
        irrigation_type: irrigationType || undefined,
        limit: PAGE_SIZE,
        offset,
      }),
    { staleTimeMs: 45_000, gcTimeMs: 300_000 },
  );
  const items = data?.items ?? [];
  const total = data?.total ?? 0;

  function onSearchSubmit(e: React.FormEvent) {
    e.preventDefault();
    setOffset(0);
    setQ(searchInput);
  }

  return (
    <AdminShell>
      <h1 style={{ marginTop: 0 }}>Plots Directory</h1>
      <p className="muted">Read-only overview of all farm plots and planted crop counts.</p>

      <form className="toolbar" onSubmit={onSearchSubmit}>
        <input
          className="input"
          placeholder="Search plot name, soil, or irrigation…"
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
        />
        <input
          className="input"
          style={{ maxWidth: 180 }}
          placeholder="Soil type filter"
          value={soilType}
          onChange={(e) => {
            setOffset(0);
            setSoilType(e.target.value);
          }}
        />
        <input
          className="input"
          style={{ maxWidth: 180 }}
          placeholder="Irrigation filter"
          value={irrigationType}
          onChange={(e) => {
            setOffset(0);
            setIrrigationType(e.target.value);
          }}
        />
        <button type="submit" className="btn">Search</button>
      </form>

      {error && <div className="error">{error}</div>}
      {loading && <div className="card">Loading plots…</div>}

      {!loading && !error && (
        <div className="card">
          {items.length === 0 ? (
            <p className="muted" style={{ margin: 0 }}>No plots matched the current filters.</p>
          ) : (
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Plot Name</th>
                    <th>Farm</th>
                    <th>Owner</th>
                    <th>Area</th>
                    <th>Soil</th>
                    <th>Irrigation</th>
                    <th>Crops</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((pl) => (
                    <tr key={pl.id}>
                      <td><strong>{pl.name}</strong></td>
                      <td>
                        <Link href={`/farms/${pl.farm_id}`} className="link-primary">
                          {pl.farm_name ?? pl.farm_id}
                        </Link>
                      </td>
                      <td>
                        <Link href={`/farmers/${pl.owner_id}`} className="link-primary">
                          {pl.owner_name ?? pl.owner_id}
                        </Link>
                      </td>
                      <td>{pl.area !== null ? `${pl.area} ${pl.area_unit}` : "—"}</td>
                      <td>{pl.soil_type ?? "—"}</td>
                      <td>{pl.irrigation_type ?? "—"}</td>
                      <td>{pl.crop_count}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="pagination">
            <span className="muted">
              Showing {items.length} of {total} plots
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
