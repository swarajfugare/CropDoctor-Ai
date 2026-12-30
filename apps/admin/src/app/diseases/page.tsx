"use client";

import Link from "next/link";
import { FormEvent, useCallback, useEffect, useState } from "react";
import { AdminShell } from "@/components/AdminShell";
import { fetchAdminDiseases, LanguageCode, PaginatedDiseases } from "@/lib/adminApi";

const PAGE_SIZE = 20;

export default function DiseasesPage() {
  const [data, setData] = useState<PaginatedDiseases | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [language, setLanguage] = useState<"" | LanguageCode>("");
  const [published, setPublished] = useState<"" | "true" | "false">("");
  const [searchInput, setSearchInput] = useState("");
  const [query, setQuery] = useState("");
  const [offset, setOffset] = useState(0);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchAdminDiseases({
        language: language || undefined,
        is_published: published === "" ? undefined : published === "true",
        q: query || undefined,
        limit: PAGE_SIZE,
        offset,
      });
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load disease knowledge.");
    } finally {
      setLoading(false);
    }
  }, [language, published, query, offset]);

  useEffect(() => {
    void load();
  }, [load]);

  function onSearch(e: FormEvent) {
    e.preventDefault();
    setOffset(0);
    setQuery(searchInput);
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
          <h1 style={{ margin: "0 0 6px" }}>Disease Knowledge</h1>
          <p className="muted" style={{ margin: 0 }}>
            Multilingual (English, Hindi, Marathi) source-backed crop disease entries. Unreviewed
            entries cannot be published.
          </p>
        </div>
        <Link className="btn" href="/diseases/new" style={{ textDecoration: "none" }}>
          + New Entry
        </Link>
      </div>

      <form className="toolbar" onSubmit={onSearch}>
        <input
          className="input"
          type="search"
          placeholder="Search crop, disease name, or symptoms…"
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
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
          value={published}
          onChange={(e) => {
            setOffset(0);
            setPublished(e.target.value as "" | "true" | "false");
          }}
        >
          <option value="">All statuses</option>
          <option value="true">Published</option>
          <option value="false">Draft</option>
        </select>
        <button className="btn" type="submit">
          Search
        </button>
      </form>

      {error && <div className="error">{error}</div>}

      <div className="card">
        {loading ? (
          <div>
            <div className="skeleton" style={{ width: "40%" }} />
            <div className="skeleton" style={{ width: "88%" }} />
          </div>
        ) : !data || data.items.length === 0 ? (
          <p className="muted" style={{ margin: 0 }}>
            No disease knowledge entries found. Create a draft entry to begin.
          </p>
        ) : (
          <>
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Disease</th>
                    <th>Crop</th>
                    <th>Language</th>
                    <th>Reviewer</th>
                    <th>Status</th>
                    <th>Updated</th>
                  </tr>
                </thead>
                <tbody>
                  {data.items.map((item) => (
                    <tr key={item.id}>
                      <td>
                        <Link className="link-primary" href={`/diseases/${item.id}`}>
                          {item.disease_name}
                        </Link>
                      </td>
                      <td>{item.crop_name}</td>
                      <td>{item.language.toUpperCase()}</td>
                      <td>{item.reviewed_by ?? "Unreviewed"}</td>
                      <td>
                        <span
                          className={`badge ${item.is_published ? "badge-active" : "badge-neutral"}`}
                        >
                          {item.is_published ? "Published" : "Draft"}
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
                Showing {start}–{end} of {total} entries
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
