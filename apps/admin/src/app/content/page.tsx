"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";
import { AdminShell } from "@/components/AdminShell";
import { BlogStatus, fetchAdminBlogs, LanguageCode } from "@/lib/adminApi";
import { useAdminQuery } from "@/lib/useAdminQuery";

const PAGE_SIZE = 20;

export default function ContentPage() {
  const [language, setLanguage] = useState<"" | LanguageCode>("");
  const [statusFilter, setStatusFilter] = useState<"" | BlogStatus>("");
  const [searchInput, setSearchInput] = useState("");
  const [query, setQuery] = useState("");
  const [offset, setOffset] = useState(0);

  const { data, isLoading: loading, error } = useAdminQuery(
    `admin:blogs:${language}:${statusFilter}:${query}:${offset}`,
    () =>
      fetchAdminBlogs({
        language: language || undefined,
        status: statusFilter || undefined,
        q: query || undefined,
        limit: PAGE_SIZE,
        offset,
      }),
    { staleTimeMs: 45_000, gcTimeMs: 300_000 },
  );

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
          <h1 style={{ margin: "0 0 6px" }}>Blog &amp; Educational Content</h1>
          <p className="muted" style={{ margin: 0 }}>
            Multilingual (English, Hindi, Marathi) articles for the public CropDoctor AI website.
          </p>
        </div>
        <Link className="btn" href="/content/new" style={{ textDecoration: "none" }}>
          + New Article
        </Link>
      </div>

      <form className="toolbar" onSubmit={onSearch}>
        <input
          className="input"
          type="search"
          placeholder="Search title, slug, or summary…"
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
          value={statusFilter}
          onChange={(e) => {
            setOffset(0);
            setStatusFilter(e.target.value as "" | BlogStatus);
          }}
        >
          <option value="">All statuses</option>
          <option value="draft">Draft</option>
          <option value="published">Published</option>
          <option value="archived">Archived</option>
        </select>
        <button className="btn" type="submit">
          Search
        </button>
      </form>

      {error && <div className="error">{error}</div>}

      <div className="card">
        {loading ? (
          <div>
            <div className="skeleton" style={{ width: "45%" }} />
            <div className="skeleton" style={{ width: "88%" }} />
          </div>
        ) : !data || data.items.length === 0 ? (
          <p className="muted" style={{ margin: 0 }}>
            No blog articles found. Create a draft article to begin.
          </p>
        ) : (
          <>
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Title</th>
                    <th>Slug</th>
                    <th>Language</th>
                    <th>Status</th>
                    <th>Published</th>
                    <th>Updated</th>
                  </tr>
                </thead>
                <tbody>
                  {data.items.map((item) => (
                    <tr key={item.id}>
                      <td>
                        <Link className="link-primary" href={`/content/${item.id}`}>
                          {item.title}
                        </Link>
                      </td>
                      <td>
                        <code>{item.slug}</code>
                      </td>
                      <td>{item.language.toUpperCase()}</td>
                      <td>
                        <span
                          className={`badge ${
                            item.status === "published"
                              ? "badge-active"
                              : item.status === "archived"
                                ? "badge-inactive"
                                : "badge-neutral"
                          }`}
                        >
                          {item.status}
                        </span>
                      </td>
                      <td>
                        {item.published_at ? new Date(item.published_at).toLocaleDateString() : "—"}
                      </td>
                      <td>{new Date(item.updated_at).toLocaleDateString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="pagination">
              <span className="muted">
                Showing {start}–{end} of {total} articles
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
