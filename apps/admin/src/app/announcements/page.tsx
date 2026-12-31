"use client";

import { useState } from "react";
import { AdminShell } from "@/components/AdminShell";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { useToast } from "@/components/ToastProvider";
import { invalidateAdminQueries } from "@/lib/adminQueryCache";
import { useAdminQuery } from "@/lib/useAdminQuery";
import {
  AdminAnnouncement,
  createAdminAnnouncement,
  deleteAdminAnnouncement,
  listAdminAnnouncements,
  sendAdminNotification,
  updateAdminAnnouncement,
} from "@/lib/adminApi";

function slugifyTitle(value: string): string {
  const base = value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
  if (base.length >= 2) return base.slice(0, 100);
  return `announcement-${Date.now().toString(36)}`;
}

function toLocalDateTimeInput(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function toIsoOrNull(localVal: string): string | null {
  if (!localVal.trim()) return null;
  const d = new Date(localVal);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

export default function AnnouncementsPage() {
  const { notify: showToast } = useToast();
  const [lang, setLang] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [q, setQ] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<AdminAnnouncement | null>(null);

  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<AdminAnnouncement | null>(null);
  const [title, setTitle] = useState("");
  const [slug, setSlug] = useState("");
  const [slugManuallyEdited, setSlugManuallyEdited] = useState(false);
  const [shortDesc, setShortDesc] = useState("");
  const [fullDesc, setFullDesc] = useState("");
  const [category, setCategory] = useState("platform_update");
  const [featuredImage, setFeaturedImage] = useState("");
  const [ctaText, setCtaText] = useState("");
  const [ctaUrl, setCtaUrl] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [formLang, setFormLang] = useState<"mr" | "hi" | "en">("mr");
  const [priority, setPriority] = useState<"low" | "normal" | "high" | "urgent">("normal");
  const [formStatus, setFormStatus] = useState<"draft" | "published" | "archived">("published");
  const [alsoPushNotify, setAlsoPushNotify] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const queryKey = `admin:announcements:${lang}:${statusFilter}:${q}`;
  const announcementsQuery = useAdminQuery(
    queryKey,
    () =>
      listAdminAnnouncements({
        language: lang || undefined,
        status: statusFilter || undefined,
        q: q || undefined,
        limit: 50,
      }),
    { staleTimeMs: 120_000, gcTimeMs: 20 * 60_000 },
  );

  const items = announcementsQuery.data?.items ?? [];
  const total = announcementsQuery.data?.total ?? 0;
  const loading = announcementsQuery.isLoading;

  const load = async () => {
    invalidateAdminQueries("admin:announcements");
    await announcementsQuery.refetch(true);
  };

  function resetForm() {
    setEditing(null);
    setTitle("");
    setSlug("");
    setSlugManuallyEdited(false);
    setShortDesc("");
    setFullDesc("");
    setCategory("platform_update");
    setFeaturedImage("");
    setCtaText("");
    setCtaUrl("");
    setStartDate("");
    setEndDate("");
    setFormLang("mr");
    setPriority("normal");
    setFormStatus("published");
    setAlsoPushNotify(false);
    setFormError(null);
  }

  function openCreate() {
    resetForm();
    setShowForm(true);
  }

  function openEdit(a: AdminAnnouncement) {
    setEditing(a);
    setTitle(a.title);
    setSlug(a.slug);
    setSlugManuallyEdited(true);
    setShortDesc(a.short_description);
    setFullDesc(a.full_description);
    setCategory(a.category || "platform_update");
    setFeaturedImage(a.featured_image ?? "");
    setCtaText(a.cta_text ?? "");
    setCtaUrl(a.cta_url ?? "");
    setStartDate(toLocalDateTimeInput(a.start_date));
    setEndDate(toLocalDateTimeInput(a.end_date));
    setFormLang(a.language);
    setPriority(a.priority);
    setFormStatus(a.status);
    setAlsoPushNotify(false);
    setFormError(null);
    setShowForm(true);
  }

  async function maybeSendPushNotification(savedTitle: string, savedBody: string, savedLang: "mr" | "hi" | "en", link: string) {
    try {
      const res = await sendAdminNotification({
        title: savedTitle,
        body: savedBody,
        category: "announcements",
        language: savedLang,
        target_type: "all",
        target_payload: {},
        deep_link: link || "/announcements",
      });
      if (!res.fcm_configured) {
        showToast("Announcement saved, but FCM push is not configured on the server.", "error");
      } else {
        showToast(
          `Announcement saved & push queued (${res.notification.delivered_count} delivered, ${res.notification.failed_count} failed).`,
          "success",
        );
      }
    } catch (pushErr) {
      showToast(
        `Announcement saved, but push notification failed: ${pushErr instanceof Error ? pushErr.message : "Unknown error"}`,
        "error",
      );
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);

    const trimmedTitle = title.trim();
    const trimmedShort = shortDesc.trim();
    const trimmedFull = fullDesc.trim();
    const finalSlug = (slug.trim() || slugifyTitle(trimmedTitle)).toLowerCase();

    if (trimmedTitle.length < 3) {
      setFormError("Title must be at least 3 characters.");
      return;
    }
    if (trimmedShort.length < 5) {
      setFormError("Short description must be at least 5 characters.");
      return;
    }
    if (trimmedFull.length < 10) {
      setFormError("Full description must be at least 10 characters.");
      return;
    }
    if (!/^[a-z0-9][a-z0-9-]{1,118}[a-z0-9]$/.test(finalSlug)) {
      setFormError("Slug must contain only lowercase letters, numbers, and hyphens (min 3 characters).");
      return;
    }

    const payload = {
      title: trimmedTitle,
      slug: finalSlug,
      short_description: trimmedShort,
      full_description: trimmedFull,
      category: category.trim() || "platform_update",
      featured_image: featuredImage.trim() || null,
      cta_text: ctaText.trim() || null,
      cta_url: ctaUrl.trim() || null,
      start_date: toIsoOrNull(startDate),
      end_date: toIsoOrNull(endDate),
      language: formLang,
      priority,
      status: formStatus,
    };

    setSubmitting(true);
    try {
      if (editing) {
        await updateAdminAnnouncement(editing.id, payload);
        if (alsoPushNotify && formStatus === "published") {
          await maybeSendPushNotification(trimmedTitle, trimmedShort, formLang, ctaUrl.trim());
        } else {
          showToast("Announcement updated.", "success");
        }
      } else {
        await createAdminAnnouncement(payload);
        if (alsoPushNotify && formStatus === "published") {
          await maybeSendPushNotification(trimmedTitle, trimmedShort, formLang, ctaUrl.trim());
        } else {
          showToast("Announcement created.", "success");
        }
      }
      setShowForm(false);
      resetForm();
      await load();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Save failed.";
      setFormError(msg);
      showToast(msg, "error");
    } finally {
      setSubmitting(false);
    }
  }

  async function setAnnouncementStatus(a: AdminAnnouncement, nextStatus: "published" | "draft" | "archived") {
    try {
      await updateAdminAnnouncement(a.id, { status: nextStatus });
      showToast(`Announcement ${nextStatus}.`, "success");
      await load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Update failed.", "error");
    }
  }

  return (
    <AdminShell>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12, marginBottom: 16 }}>
        <div>
          <h1 style={{ margin: 0 }}>Announcements</h1>
          <p style={{ margin: "4px 0 0", color: "var(--muted)" }}>
            Publish platform updates to the Public Website & Android Farmer Dashboard ({total} total).
          </p>
        </div>
        <button
          type="button"
          className="btn"
          onClick={() => {
            if (showForm) {
              setShowForm(false);
              resetForm();
            } else {
              openCreate();
            }
          }}
        >
          {showForm ? "Cancel" : "+ New Announcement"}
        </button>
      </div>

      {showForm && (
        <form className="card" onSubmit={(e) => void handleSubmit(e)} style={{ display: "grid", gap: 12, marginBottom: 16 }}>
          <h3 style={{ margin: 0 }}>{editing ? `Edit: ${editing.title}` : "Create New Announcement"}</h3>
          {formError && <div className="error">{formError}</div>}

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: 10 }}>
            <div>
              <label className="muted" style={{ fontSize: "0.78rem", display: "block", marginBottom: 4 }}>Title *</label>
              <input
                className="input"
                placeholder="e.g. Kharif 2026 Crop Advisory Update"
                value={title}
                onChange={(e) => {
                  const val = e.target.value;
                  setTitle(val);
                  if (!slugManuallyEdited && !editing) {
                    setSlug(slugifyTitle(val));
                  }
                }}
                required
              />
            </div>
            <div>
              <label className="muted" style={{ fontSize: "0.78rem", display: "block", marginBottom: 4 }}>
                URL Slug (auto-generated if blank)
              </label>
              <input
                className="input"
                placeholder="e.g. kharif-2026-update"
                value={slug}
                onChange={(e) => {
                  setSlug(e.target.value);
                  setSlugManuallyEdited(true);
                }}
              />
            </div>
          </div>

          <div>
            <label className="muted" style={{ fontSize: "0.78rem", display: "block", marginBottom: 4 }}>Short Description *</label>
            <input
              className="input"
              placeholder="Brief summary shown in cards & push notifications (min 5 chars)"
              value={shortDesc}
              onChange={(e) => setShortDesc(e.target.value)}
              required
            />
          </div>

          <div>
            <label className="muted" style={{ fontSize: "0.78rem", display: "block", marginBottom: 4 }}>Full Description *</label>
            <textarea
              className="input"
              rows={4}
              placeholder="Complete announcement details (min 10 chars)"
              value={fullDesc}
              onChange={(e) => setFullDesc(e.target.value)}
              required
            />
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", gap: 10 }}>
            <div>
              <label className="muted" style={{ fontSize: "0.78rem", display: "block", marginBottom: 4 }}>Category</label>
              <select className="input" value={category} onChange={(e) => setCategory(e.target.value)}>
                <option value="platform_update">Platform Update</option>
                <option value="weather_alert">Weather Alert</option>
                <option value="crop_advisory">Crop Advisory</option>
                <option value="release">App Release</option>
                <option value="maintenance">Maintenance</option>
              </select>
            </div>
            <div>
              <label className="muted" style={{ fontSize: "0.78rem", display: "block", marginBottom: 4 }}>Language</label>
              <select className="input" value={formLang} onChange={(e) => setFormLang(e.target.value as "mr" | "hi" | "en")}>
                <option value="mr">Marathi (mr)</option>
                <option value="hi">Hindi (hi)</option>
                <option value="en">English (en)</option>
              </select>
            </div>
            <div>
              <label className="muted" style={{ fontSize: "0.78rem", display: "block", marginBottom: 4 }}>Priority</label>
              <select className="input" value={priority} onChange={(e) => setPriority(e.target.value as "low" | "normal" | "high" | "urgent")}>
                <option value="low">Low</option>
                <option value="normal">Normal</option>
                <option value="high">High</option>
                <option value="urgent">Urgent</option>
              </select>
            </div>
            <div>
              <label className="muted" style={{ fontSize: "0.78rem", display: "block", marginBottom: 4 }}>Status</label>
              <select className="input" value={formStatus} onChange={(e) => setFormStatus(e.target.value as "draft" | "published" | "archived")}>
                <option value="published">Published (Live)</option>
                <option value="draft">Draft (Hidden)</option>
                <option value="archived">Archived</option>
              </select>
            </div>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 10 }}>
            <div>
              <label className="muted" style={{ fontSize: "0.78rem", display: "block", marginBottom: 4 }}>Start Date (Optional Schedule)</label>
              <input className="input" type="datetime-local" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
            </div>
            <div>
              <label className="muted" style={{ fontSize: "0.78rem", display: "block", marginBottom: 4 }}>End Date (Optional Expiry)</label>
              <input className="input" type="datetime-local" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
            </div>
            <div>
              <label className="muted" style={{ fontSize: "0.78rem", display: "block", marginBottom: 4 }}>Featured Image URL (Optional)</label>
              <input className="input" placeholder="https://..." value={featuredImage} onChange={(e) => setFeaturedImage(e.target.value)} />
            </div>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 10 }}>
            <div>
              <label className="muted" style={{ fontSize: "0.78rem", display: "block", marginBottom: 4 }}>CTA Button Label (Optional)</label>
              <input className="input" placeholder="e.g. Open Scanner" value={ctaText} onChange={(e) => setCtaText(e.target.value)} />
            </div>
            <div>
              <label className="muted" style={{ fontSize: "0.78rem", display: "block", marginBottom: 4 }}>CTA Link URL (Optional)</label>
              <input className="input" placeholder="e.g. /mr/download" value={ctaUrl} onChange={(e) => setCtaUrl(e.target.value)} />
            </div>
          </div>

          {formStatus === "published" && (
            <label style={{ display: "inline-flex", alignItems: "center", gap: 8, fontSize: "0.9rem", cursor: "pointer" }}>
              <input
                type="checkbox"
                checked={alsoPushNotify}
                onChange={(e) => setAlsoPushNotify(e.target.checked)}
              />
              <span>Also send Android Push Notification (FCM) to farmers upon publishing</span>
            </label>
          )}

          <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
            <button type="submit" className="btn" disabled={submitting}>
              {submitting ? "Saving…" : editing ? "Save Changes" : "Create Announcement"}
            </button>
            <button
              type="button"
              className="btn-outline"
              onClick={() => {
                setShowForm(false);
                resetForm();
              }}
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      <div className="card" style={{ marginBottom: 16, display: "flex", gap: 10, flexWrap: "wrap" }}>
        <input className="input" placeholder="Search title or slug…" value={q} onChange={(e) => setQ(e.target.value)} style={{ flex: "1 1 220px" }} />
        <select className="input" value={lang} onChange={(e) => setLang(e.target.value)} style={{ width: 150 }}>
          <option value="">All Languages</option>
          <option value="mr">Marathi</option>
          <option value="hi">Hindi</option>
          <option value="en">English</option>
        </select>
        <select className="input" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} style={{ width: 150 }}>
          <option value="">All Statuses</option>
          <option value="published">Published</option>
          <option value="draft">Draft</option>
          <option value="archived">Archived</option>
        </select>
      </div>

      <div className="card" style={{ overflowX: "auto" }}>
        {loading ? (
          <p>Loading announcements…</p>
        ) : items.length === 0 ? (
          <p style={{ color: "var(--muted)" }}>No announcements found.</p>
        ) : (
          <table className="table" style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead>
              <tr>
                <th align="left">Title & Schedule</th>
                <th align="left">Category</th>
                <th align="left">Lang</th>
                <th align="left">Priority</th>
                <th align="left">Status</th>
                <th align="right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {items.map((a) => (
                <tr key={a.id}>
                  <td>
                    <div style={{ fontWeight: 600 }}>{a.title}</div>
                    <div style={{ fontSize: "0.82rem", color: "var(--muted)" }}>{a.short_description}</div>
                    {(a.start_date || a.end_date) && (
                      <div style={{ fontSize: "0.75rem", color: "var(--muted)", marginTop: 2 }}>
                        {a.start_date ? `From: ${new Date(a.start_date).toLocaleDateString()}` : ""}{" "}
                        {a.end_date ? `Until: ${new Date(a.end_date).toLocaleDateString()}` : ""}
                      </div>
                    )}
                  </td>
                  <td><span className="pill">{a.category || "platform_update"}</span></td>
                  <td>{a.language}</td>
                  <td><span className="pill">{a.priority}</span></td>
                  <td><span className="pill">{a.status}</span></td>
                  <td align="right" style={{ whiteSpace: "nowrap" }}>
                    <button
                      type="button"
                      className="btn-outline"
                      style={{ padding: "4px 10px", fontSize: "0.8rem", marginRight: 6 }}
                      onClick={() => openEdit(a)}
                    >
                      Edit
                    </button>
                    {a.status !== "published" ? (
                      <button
                        type="button"
                        className="btn-outline"
                        style={{ padding: "4px 10px", fontSize: "0.8rem", marginRight: 6 }}
                        onClick={() => void setAnnouncementStatus(a, "published")}
                      >
                        Publish
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="btn-outline"
                        style={{ padding: "4px 10px", fontSize: "0.8rem", marginRight: 6 }}
                        onClick={() => void setAnnouncementStatus(a, "draft")}
                      >
                        Unpublish
                      </button>
                    )}
                    <button
                      type="button"
                      className="btn-outline"
                      style={{ padding: "4px 10px", fontSize: "0.8rem", color: "#b91c1c" }}
                      onClick={() => setDeleteTarget(a)}
                    >
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Announcement"
        message={`Delete announcement "${deleteTarget?.title ?? ""}"?`}
        confirmLabel="Delete"
        danger
        onConfirm={async () => {
          if (!deleteTarget) return;
          await deleteAdminAnnouncement(deleteTarget.id);
          setDeleteTarget(null);
          showToast("Announcement deleted.", "success");
          await load();
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </AdminShell>
  );
}
