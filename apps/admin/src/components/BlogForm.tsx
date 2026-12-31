"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";
import { AdminBlogItem, BlogPayload, BlogStatus, LanguageCode } from "@/lib/adminApi";

interface BlogFormProps {
  initial?: AdminBlogItem;
  submitLabel: string;
  onSubmit: (payload: BlogPayload) => Promise<void>;
}

export function BlogForm({ initial, submitLabel, onSubmit }: BlogFormProps) {
  const [slug, setSlug] = useState(initial?.slug ?? "");
  const [language, setLanguage] = useState<LanguageCode>(initial?.language ?? "en");
  const [title, setTitle] = useState(initial?.title ?? "");
  const [summary, setSummary] = useState(initial?.summary ?? "");
  const [body, setBody] = useState(initial?.body ?? "");
  const [coverImage, setCoverImage] = useState(initial?.cover_image ?? "");
  const [status, setStatus] = useState<BlogStatus>(initial?.status ?? "draft");
  const [seoTitle, setSeoTitle] = useState(initial?.seo_title ?? "");
  const [metaDescription, setMetaDescription] = useState(initial?.meta_description ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      await onSubmit({
        slug: slug.trim().toLowerCase(),
        language,
        title: title.trim(),
        summary: summary.trim() || null,
        body: body.trim(),
        cover_image: coverImage.trim() || null,
        status,
        seo_title: seoTitle.trim() || null,
        meta_description: metaDescription.trim() || null,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save blog article.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="card" onSubmit={handleSubmit} style={{ display: "grid", gap: 14 }}>
      {error && <div className="error">{error}</div>}

      <div className="grid" style={{ marginTop: 0 }}>
        <label style={{ display: "grid", gap: 6 }}>
          <span className="muted">Slug (lowercase-with-hyphens) *</span>
          <input
            className="input"
            required
            value={slug}
            onChange={(e) => setSlug(e.target.value)}
            placeholder="e.g., healthy-tomato-nursery"
          />
        </label>

        <label style={{ display: "grid", gap: 6 }}>
          <span className="muted">Language *</span>
          <select
            className="select"
            value={language}
            onChange={(e) => setLanguage(e.target.value as LanguageCode)}
          >
            <option value="en">English (EN)</option>
            <option value="hi">Hindi (HI)</option>
            <option value="mr">Marathi (MR)</option>
          </select>
        </label>

        <label style={{ display: "grid", gap: 6 }}>
          <span className="muted">Status</span>
          <select
            className="select"
            value={status}
            onChange={(e) => setStatus(e.target.value as BlogStatus)}
          >
            <option value="draft">Draft</option>
            <option value="published">Published</option>
            <option value="archived">Archived</option>
          </select>
        </label>
      </div>

      <label className="field">
        <span className="field-label">Article Title <span className="field-required">*</span></span>
        <input
          className="input"
          required
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Farmer-friendly educational headline"
        />
      </label>

      <label className="field">
        <span className="field-label">Summary</span>
        <textarea
          className="input"
          rows={2}
          value={summary}
          onChange={(e) => setSummary(e.target.value)}
          placeholder="Short excerpt displayed in blog listings."
        />
      </label>

      <label className="field">
        <span className="field-label">Article Body <span className="field-required">*</span></span>
        <textarea
          className="input"
          required
          rows={8}
          value={body}
          onChange={(e) => setBody(e.target.value)}
          placeholder="Write responsible, practical, educational agricultural content."
        />
      </label>

      <label style={{ display: "grid", gap: 6 }}>
        <span className="muted">Cover Image URL (optional, public assets only)</span>
        <input
          className="input"
          type="url"
          value={coverImage}
          onChange={(e) => setCoverImage(e.target.value)}
          placeholder="https://... (never link private farmer scan images)"
        />
      </label>

      <div className="grid" style={{ marginTop: 0 }}>
        <label style={{ display: "grid", gap: 6 }}>
          <span className="muted">SEO Title</span>
          <input
            className="input"
            value={seoTitle}
            onChange={(e) => setSeoTitle(e.target.value)}
          />
        </label>
        <label style={{ display: "grid", gap: 6 }}>
          <span className="muted">Meta Description</span>
          <input
            className="input"
            value={metaDescription}
            onChange={(e) => setMetaDescription(e.target.value)}
          />
        </label>
      </div>

      <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
        <button className="btn" type="submit" disabled={saving}>
          {saving ? "Saving…" : submitLabel}
        </button>
        <Link className="btn-outline" href="/content" style={{ textDecoration: "none" }}>
          Cancel
        </Link>
      </div>
    </form>
  );
}
