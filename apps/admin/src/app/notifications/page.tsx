"use client";

import { FormEvent, useState } from "react";
import { AdminShell } from "@/components/AdminShell";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { useToast } from "@/components/ToastProvider";
import {
  getAdminNotificationStatus,
  listAdminNotifications,
  NotificationCategory,
  NotificationTargetType,
  sendAdminNotification,
} from "@/lib/adminApi";
import { invalidateAdminQueries } from "@/lib/adminQueryCache";
import { useAdminQuery } from "@/lib/useAdminQuery";

export default function NotificationsPage() {
  const { notify } = useToast();
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [category, setCategory] = useState<NotificationCategory>("advisories");
  const [language, setLanguage] = useState<"mr" | "hi" | "en" | "all">("mr");
  const [targetType, setTargetType] = useState<NotificationTargetType>("all");
  const [targetValue, setTargetValue] = useState("");
  const [deepLink, setDeepLink] = useState("/dashboard");
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [sending, setSending] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const statusQ = useAdminQuery("admin:notifications:status", getAdminNotificationStatus, {
    staleTimeMs: 30_000,
    gcTimeMs: 120_000,
  });

  const historyQ = useAdminQuery(
    "admin:notifications:list",
    () => listAdminNotifications(25, 0),
    { staleTimeMs: 30_000, gcTimeMs: 120_000 },
  );

  function buildTargetPayload(): Record<string, unknown> {
    if (targetType === "language") return { language: targetValue.trim() || language };
    if (targetType === "district") return { district: targetValue.trim() };
    if (targetType === "crop") return { crop_name: targetValue.trim() };
    if (targetType === "user_ids") {
      return {
        user_ids: targetValue
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
      };
    }
    return {};
  }

  function onComposeSubmit(e: FormEvent) {
    e.preventDefault();
    setFormError(null);
    if (title.trim().length < 2) {
      setFormError("Notification title must be at least 2 characters.");
      return;
    }
    if (body.trim().length < 2) {
      setFormError("Notification body must be at least 2 characters.");
      return;
    }
    if ((targetType === "district" || targetType === "crop" || targetType === "user_ids") && !targetValue.trim()) {
      setFormError("Please provide a target value for the selected audience filter.");
      return;
    }
    setConfirmOpen(true);
  }

  async function executeSend() {
    setConfirmOpen(false);
    setSending(true);
    setFormError(null);
    try {
      const res = await sendAdminNotification({
        title: title.trim(),
        body: body.trim(),
        category,
        language,
        target_type: targetType,
        target_payload: buildTargetPayload(),
        deep_link: deepLink,
      });
      invalidateAdminQueries("admin:notifications");
      await Promise.all([statusQ.refetch(), historyQ.refetch()]);
      if (res.notification.status === "sent" || res.notification.status === "partial") {
        notify(
          `Dispatched to ${res.notification.delivered_count} device(s) (${res.notification.failed_count} failed).`,
          "success",
        );
        setTitle("");
        setBody("");
      } else {
        notify(
          res.notification.error_summary || "Notification recorded as failed (0 delivered).",
          "error",
        );
      }
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Failed to dispatch notification.");
    } finally {
      setSending(false);
    }
  }

  const status = statusQ.data;
  const items = historyQ.data?.items ?? [];

  return (
    <AdminShell>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12, flexWrap: "wrap", marginBottom: 16 }}>
        <div>
          <h1 style={{ margin: "0 0 6px" }}>Push Notifications</h1>
          <p className="muted" style={{ margin: 0 }}>
            Send targeted Firebase Cloud Messaging (FCM) alerts to registered CropDoctor AI Android devices.
          </p>
        </div>
        <button
          type="button"
          className="btn-outline btn-sm"
          onClick={() => {
            void statusQ.refetch();
            void historyQ.refetch();
          }}
        >
          Refresh
        </button>
      </div>

      {status && !status.fcm_configured && (
        <div
          className="card"
          style={{
            marginBottom: 16,
            borderColor: "#f59e0b",
            background: "#fffbeb",
            color: "#92400e",
          }}
        >
          <strong>FCM Server Credentials Not Configured:</strong>{" "}
          <code>FCM_PROJECT_ID</code> and <code>GOOGLE_APPLICATION_CREDENTIALS</code> (or{" "}
          <code>FCM_SERVICE_ACCOUNT_JSON</code>) are not set on the server. Notifications will be
          logged as <code>failed</code> until live Firebase credentials are configured.
        </div>
      )}

      <div className="kpi-grid" style={{ marginBottom: 18 }}>
        <div className="kpi-card">
          <div className="kpi-label">Active Devices</div>
          <div className="kpi-value">{status?.active_devices_count ?? "—"}</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Campaigns Sent</div>
          <div className="kpi-value">{status?.total_notifications_sent ?? "—"}</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Delivered</div>
          <div className="kpi-value">{status?.total_deliveries ?? "—"}</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Failed</div>
          <div className="kpi-value">{status?.failed_deliveries ?? "—"}</div>
        </div>
      </div>

      <div className="grid" style={{ marginBottom: 20 }}>
        <form className="card" onSubmit={onComposeSubmit} style={{ display: "grid", gap: 14 }}>
          <h2 style={{ margin: 0, fontSize: "1.1rem" }}>Compose Notification</h2>
          {formError && <div className="error">{formError}</div>}

          <div className="form-grid">
            <label className="field">
              <span className="field-label">
                Title <span className="field-required">*</span>
              </span>
              <input
                className="input"
                required
                maxLength={120}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Weather Alert: Heavy Rain Expected"
              />
            </label>

            <label className="field">
              <span className="field-label">Category</span>
              <select
                className="select"
                value={category}
                onChange={(e) => setCategory(e.target.value as NotificationCategory)}
              >
                <option value="advisories">Advisories</option>
                <option value="weather_alerts">Weather Alerts</option>
                <option value="scan_updates">Scan Updates</option>
                <option value="announcements">Announcements</option>
              </select>
            </label>

            <label className="field">
              <span className="field-label">Target Audience</span>
              <select
                className="select"
                value={targetType}
                onChange={(e) => setTargetType(e.target.value as NotificationTargetType)}
              >
                <option value="all">All Active Devices</option>
                <option value="language">By App Language</option>
                <option value="district">By District</option>
                <option value="crop">By Crop</option>
                <option value="user_ids">Specific Farmer UUIDs</option>
              </select>
            </label>

            <label className="field">
              <span className="field-label">Language</span>
              <select
                className="select"
                value={language}
                onChange={(e) => setLanguage(e.target.value as "mr" | "hi" | "en" | "all")}
              >
                <option value="mr">Marathi (mr)</option>
                <option value="hi">Hindi (hi)</option>
                <option value="en">English (en)</option>
                <option value="all">All Languages</option>
              </select>
            </label>
          </div>

          {targetType !== "all" && (
            <label className="field">
              <span className="field-label">
                {targetType === "language"
                  ? "Target Language Code (mr / hi / en)"
                  : targetType === "district"
                    ? "District Name"
                    : targetType === "crop"
                      ? "Crop Name"
                      : "Farmer UUIDs (comma-separated)"}
              </span>
              <input
                className="input"
                value={targetValue}
                onChange={(e) => setTargetValue(e.target.value)}
                placeholder={
                  targetType === "district"
                    ? "e.g., Nashik"
                    : targetType === "crop"
                      ? "e.g., Tomato"
                      : targetType === "language"
                        ? "mr"
                        : "uuid-1, uuid-2"
                }
              />
            </label>
          )}

          <label className="field">
            <span className="field-label">Deep Link Screen</span>
            <select className="select" value={deepLink} onChange={(e) => setDeepLink(e.target.value)}>
              <option value="/dashboard">Home Dashboard</option>
              <option value="/advisory">Farmer Advisories</option>
              <option value="/scanner">AI Leaf Scanner</option>
              <option value="/history">Scan History</option>
              <option value="/farms">My Farms</option>
              <option value="/profile">Profile & Preferences</option>
            </select>
          </label>

          <label className="field">
            <span className="field-label">
              Message Body <span className="field-required">*</span>
            </span>
            <textarea
              className="textarea"
              required
              rows={4}
              maxLength={1000}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Write clear, actionable farmer guidance..."
            />
          </label>

          <div style={{ display: "flex", justifyContent: "flex-end", gap: 10 }}>
            <button type="submit" className="btn" disabled={sending}>
              {sending ? "Sending…" : "Send Push Notification"}
            </button>
          </div>
        </form>

        <div className="card" style={{ display: "grid", gap: 12, alignContent: "start" }}>
          <h2 style={{ margin: 0, fontSize: "1.1rem" }}>Mobile Notification Preview</h2>
          <div
            style={{
              border: "1px solid var(--border)",
              borderRadius: 16,
              padding: 14,
              background: "#f8faf8",
              display: "grid",
              gap: 6,
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.75rem", color: "var(--muted)" }}>
              <span>CropDoctor AI · {category.replace("_", " ")}</span>
              <span>now</span>
            </div>
            <div style={{ fontWeight: 700, fontSize: "0.98rem" }}>
              {title.trim() || "Notification title preview"}
            </div>
            <div style={{ fontSize: "0.88rem", color: "var(--muted)", whiteSpace: "pre-wrap" }}>
              {body.trim() || "Your message body will appear here on the farmer's Android lock screen and notification shade."}
            </div>
            <div style={{ fontSize: "0.75rem", color: "var(--primary)", marginTop: 4 }}>
              Opens: <code>{deepLink}</code>
            </div>
          </div>
        </div>
      </div>

      <div className="card">
        <h2 style={{ margin: "0 0 12px", fontSize: "1.1rem" }}>Delivery History</h2>
        {historyQ.isLoading ? (
          <p className="muted">Loading notification history…</p>
        ) : items.length === 0 ? (
          <p className="muted">No push notifications have been dispatched yet.</p>
        ) : (
          <div style={{ overflowX: "auto" }}>
            <table className="table">
              <thead>
                <tr>
                  <th>Title</th>
                  <th>Category</th>
                  <th>Target</th>
                  <th>Status</th>
                  <th>Delivered / Total</th>
                  <th>Sent At</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item) => (
                  <tr key={item.id}>
                    <td>
                      <div style={{ fontWeight: 600 }}>{item.title}</div>
                      <div className="muted" style={{ fontSize: "0.8rem" }}>{item.body.slice(0, 90)}</div>
                      {item.error_summary && (
                        <div style={{ fontSize: "0.76rem", color: "#b91c1c", marginTop: 4 }}>
                          {item.error_summary}
                        </div>
                      )}
                    </td>
                    <td>{item.category}</td>
                    <td>{item.target_type}</td>
                    <td>
                      <span className={`badge ${item.status === "sent" ? "badge-green" : item.status === "partial" ? "badge-amber" : "badge-red"}`}>
                        {item.status}
                      </span>
                    </td>
                    <td>
                      {item.delivered_count} / {item.recipient_count}
                    </td>
                    <td>{item.sent_at ? new Date(item.sent_at).toLocaleString() : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <ConfirmDialog
        open={confirmOpen}
        title="Confirm Push Notification"
        message={`Send "${title.trim()}" (${category}) to target "${targetType}"?`}
        confirmLabel="Send Now"
        onCancel={() => setConfirmOpen(false)}
        onConfirm={() => void executeSend()}
      />
    </AdminShell>
  );
}
