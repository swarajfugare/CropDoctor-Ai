"use client";

import Link from "next/link";
import { FormEvent, useCallback, useEffect, useState } from "react";
import { AdminShell } from "@/components/AdminShell";
import { fetchAdminFarms, PaginatedFarms } from "@/lib/adminApi";

const PAGE_SIZE = 20;

export default function FarmsPage() {
  const [data, setData] = useState<PaginatedFarms | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [searchInput, setSearchInput] = useState("");
  const [query, setQuery] = useState("");
  const [offset, setOffset] = useState(0);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchAdminFarms({
        q: query || undefined,
        limit: PAGE_SIZE,
        offset,
      });
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load farms.");
    } finally {
      setLoading(false);
    }
  }, [query, offset]);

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
      <div style={{ marginBottom: 16 }}>
        <h1 style={{ margin: "0 0 6px" }}>Farms &amp; Crops</h1>
        <p className="muted" style={{ margin: 0 }}>
          Read-only overview of registered farms, plot counts, and crop counts across CropDoctor AI.
        </p>
      </div>

      <form className="toolbar" onSubmit={onSearchSubmit}>
        <input
          className="input"
          type="search"
          placeholder="Search farm name, village, district, or state…"
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
          aria-label="Search farms"
        />
        <button className="btn" type="submit">
          Search
        </button>
        {query && (
          <button
            className="btn-outline"
            type="button"
            onClick={() => {
              setSearchInput("");
              setQuery("");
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
            <div className="skeleton" style={{ width: "84%" }} />
          </div>
        ) : !data || data.items.length === 0 ? (
          <p className="muted" style={{ margin: 0 }}>
            No farms matched your search.
          </p>
        ) : (
          <>
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Farm</th>
                    <th>Owner</th>
                    <th>Location</th>
                    <th>Area</th>
                    <th>Plots</th>
                    <th>Crops</th>
                    <th>Created</th>
                  </tr>
                </thead>
                <tbody>
                  {data.items.map((farm) => (
                    <tr key={farm.id}>
                      <td>
                        <Link className="link-primary" href={`/farms/${farm.id}`}>
                          {farm.name}
                        </Link>
                      </td>
                      <td>
                        <Link className="link-primary" href={`/farmers/${farm.owner_id}`}>
                          {farm.owner_name ?? "View farmer"}
                        </Link>
                      </td>
                      <td>
                        {[farm.village, farm.district, farm.state].filter(Boolean).join(", ") ||
                          farm.approximate_location ||
                          "—"}
                      </td>
                      <td>{farm.area != null ? `${farm.area} ${farm.area_unit}` : "—"}</td>
                      <td>{farm.plot_count}</td>
                      <td>{farm.crop_count}</td>
                      <td>{new Date(farm.created_at).toLocaleDateString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="pagination">
              <span className="muted">
                Showing {pageStart}–{pageEnd} of {total} farms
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
