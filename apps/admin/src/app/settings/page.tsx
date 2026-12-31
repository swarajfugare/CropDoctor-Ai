"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { AdminShell } from "@/components/AdminShell";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { SettingsField } from "@/components/SettingsField";
import { useToast } from "@/components/ToastProvider";
import {
  API_BASE_URL,
  AdminAppRelease,
  AdminSettingsHistoryItem,
  AdminSettingsSnapshot,
  AdminSystemStatus,
  LanguageCode,
  SettingsCategoryKey,
  fetchAdminMe,
  fetchAdminSettingsHistory,
  fetchAdminSystemStatus,
  fetchAllAdminSettings,
  getAdminAppRelease,
  resetAdminSettingKey,
  resetAdminSettingsCategory,
  sendAdminTestEmail,
  updateAdminMe,
  updateAdminPassword,
  updateAdminSettingsCategory,
  uploadAdminAppRelease,
} from "@/lib/adminApi";
import {
  CATEGORY_FIELDS,
  SETTINGS_NAV_SECTIONS,
  SettingsNavSectionId,
} from "@/lib/settingsCatalog";

export default function SettingsControlCenterPage() {
  const { notify } = useToast();

  const [activeSection, setActiveSection] = useState<SettingsNavSectionId>("general");
  const [searchQuery, setSearchQuery] = useState("");

  // Platform settings state
  const [snapshot, setSnapshot] = useState<AdminSettingsSnapshot | null>(null);
  const [drafts, setDrafts] = useState<Record<string, Record<string, unknown>>>({});
  const [loadingSettings, setLoadingSettings] = useState(true);
  const [savingCategory, setSavingCategory] = useState(false);

  // Confirm dialogs
  const [confirmResetCat, setConfirmResetCat] = useState<SettingsCategoryKey | null>(null);
  const [confirmMaintenanceSave, setConfirmMaintenanceSave] = useState(false);

  // System status & history
  const [systemStatus, setSystemStatus] = useState<AdminSystemStatus | null>(null);
  const [loadingStatus, setLoadingStatus] = useState(false);
  const [historyItems, setHistoryItems] = useState<AdminSettingsHistoryItem[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [histCatFilter, setHistCatFilter] = useState("");
  const [histActionFilter, setHistActionFilter] = useState("");
  const [histQuery, setHistQuery] = useState("");

  // SMTP Test Email
  const [testEmailTo, setTestEmailTo] = useState("");
  const [sendingTestEmail, setSendingTestEmail] = useState(false);

  // APK Upload
  const [appRelease, setAppRelease] = useState<AdminAppRelease | null>(null);
  const [apkFile, setApkFile] = useState<File | null>(null);
  const [apkVersionName, setApkVersionName] = useState("0.9.1");
  const [apkVersionCode, setApkVersionCode] = useState("2");
  const [apkNotes, setApkNotes] = useState("");
  const [uploadingApk, setUploadingApk] = useState(false);

  // Admin Profile & Password
  const profileHydratedRef = useRef(false);
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [preferredLanguage, setPreferredLanguage] = useState<LanguageCode>("en");
  const [district, setDistrict] = useState("");
  const [stateName, setStateName] = useState("");
  const [email, setEmail] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [savingPassword, setSavingPassword] = useState(false);

  async function loadAllData() {
    setLoadingSettings(true);
    try {
      const [snap, me, apk, status] = await Promise.all([
        fetchAllAdminSettings(),
        fetchAdminMe(),
        getAdminAppRelease().catch(() => null),
        fetchAdminSystemStatus().catch(() => null),
      ]);
      setSnapshot(snap);
      setDrafts(JSON.parse(JSON.stringify(snap.settings)) as Record<string, Record<string, unknown>>);
      if (me && !profileHydratedRef.current) {
        profileHydratedRef.current = true;
        setFullName(me.full_name);
        setPhone(me.phone ?? "");
        setPreferredLanguage(me.preferred_language ?? "en");
        setDistrict(me.district ?? "");
        setStateName(me.state ?? "");
        setEmail(me.email ?? "");
      }
      if (apk) {
        setAppRelease(apk);
        if (apk.version_name) setApkVersionName(apk.version_name);
        if (typeof apk.version_code === "number") setApkVersionCode(String(apk.version_code + 1));
      }
      if (status) setSystemStatus(status);
    } catch (err) {
      notify(err instanceof Error ? err.message : "Failed to load platform settings.", "error");
    } finally {
      setLoadingSettings(false);
    }
  }

  async function loadHistory() {
    setLoadingHistory(true);
    try {
      const res = await fetchAdminSettingsHistory({
        category: histCatFilter || undefined,
        action: histActionFilter || undefined,
        q: histQuery || undefined,
        limit: 80,
      });
      setHistoryItems(res.items);
    } catch (err) {
      notify(err instanceof Error ? err.message : "Failed to load settings history.", "error");
    } finally {
      setLoadingHistory(false);
    }
  }

  async function refreshSystemStatus() {
    setLoadingStatus(true);
    try {
      const status = await fetchAdminSystemStatus();
      setSystemStatus(status);
      notify("System diagnostics refreshed.", "success");
    } catch (err) {
      notify(err instanceof Error ? err.message : "Diagnostics check failed.", "error");
    } finally {
      setLoadingStatus(false);
    }
  }

  useEffect(() => {
    void loadAllData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (activeSection === "history") {
      void loadHistory();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeSection, histCatFilter, histActionFilter]);

  const activeNav = SETTINGS_NAV_SECTIONS.find((s) => s.id === activeSection) ?? SETTINGS_NAV_SECTIONS[0];

  const isDirty = useMemo(() => {
    if (!snapshot || !activeNav.isConfigurableCategory) return false;
    const cat = activeNav.id as SettingsCategoryKey;
    return JSON.stringify(snapshot.settings[cat]) !== JSON.stringify(drafts[cat]);
  }, [snapshot, drafts, activeNav]);

  const filteredSections = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return SETTINGS_NAV_SECTIONS;
    return SETTINGS_NAV_SECTIONS.filter((sec) => {
      if (sec.label.toLowerCase().includes(q) || sec.description.toLowerCase().includes(q)) return true;
      if (sec.isConfigurableCategory) {
        const fields = CATEGORY_FIELDS[sec.id as SettingsCategoryKey] ?? [];
        return fields.some(
          (f) => f.label.toLowerCase().includes(q) || f.description.toLowerCase().includes(q) || f.key.toLowerCase().includes(q),
        );
      }
      return false;
    });
  }, [searchQuery]);

  async function performSaveCategory(cat: SettingsCategoryKey) {
    setSavingCategory(true);
    try {
      const res = await updateAdminSettingsCategory(cat, drafts[cat] ?? {});
      setSnapshot((prev) =>
        prev
          ? {
              ...prev,
              storage_backend: res.storage_backend,
              last_updated_at: res.updated_at,
              settings: { ...prev.settings, [cat]: res.values },
            }
          : prev,
      );
      setDrafts((prev) => ({ ...prev, [cat]: res.values }));
      notify(`${activeNav.label} settings saved.`, "success");
    } catch (err) {
      notify(err instanceof Error ? err.message : "Failed to save settings.", "error");
    } finally {
      setSavingCategory(false);
    }
  }

  function handleSaveClick() {
    if (!activeNav.isConfigurableCategory) return;
    const cat = activeNav.id as SettingsCategoryKey;
    const draft = drafts[cat] ?? {};
    const turningOnMaintenance =
      (cat === "maintenance" || cat === "general") &&
      (draft.maintenance_mode === true || draft.api_maintenance_mode === true);
    if (turningOnMaintenance) {
      setConfirmMaintenanceSave(true);
      return;
    }
    void performSaveCategory(cat);
  }

  function handleDiscard() {
    if (!snapshot || !activeNav.isConfigurableCategory) return;
    const cat = activeNav.id as SettingsCategoryKey;
    setDrafts((prev) => ({
      ...prev,
      [cat]: JSON.parse(JSON.stringify(snapshot.settings[cat])) as Record<string, unknown>,
    }));
    notify("Unsaved changes discarded.", "info");
  }

  async function handleResetCategory(cat: SettingsCategoryKey) {
    setSavingCategory(true);
    try {
      const res = await resetAdminSettingsCategory(cat);
      setSnapshot((prev) =>
        prev
          ? {
              ...prev,
              last_updated_at: res.updated_at,
              settings: { ...prev.settings, [cat]: res.values },
            }
          : prev,
      );
      setDrafts((prev) => ({ ...prev, [cat]: res.values }));
      setConfirmResetCat(null);
      notify(`${activeNav.label} reset to defaults.`, "success");
    } catch (err) {
      notify(err instanceof Error ? err.message : "Reset failed.", "error");
    } finally {
      setSavingCategory(false);
    }
  }

  async function handleResetKey(cat: SettingsCategoryKey, key: string) {
    try {
      const res = await resetAdminSettingKey(cat, key);
      setSnapshot((prev) =>
        prev
          ? {
              ...prev,
              last_updated_at: res.updated_at,
              settings: { ...prev.settings, [cat]: res.values },
            }
          : prev,
      );
      setDrafts((prev) => ({ ...prev, [cat]: res.values }));
      notify(`Reset "${key}" to default.`, "success");
    } catch (err) {
      notify(err instanceof Error ? err.message : "Key reset failed.", "error");
    }
  }

  async function handleApkUpload(e: React.FormEvent) {
    e.preventDefault();
    if (!apkFile) {
      notify("Please select a .apk file first.", "error");
      return;
    }
    const fd = new FormData();
    fd.append("version_name", apkVersionName.trim() || "1.0.0");
    fd.append("version_code", apkVersionCode.trim() || "1");
    if (apkNotes.trim()) fd.append("release_notes", apkNotes.trim());
    fd.append("file", apkFile);
    setUploadingApk(true);
    try {
      const updated = await uploadAdminAppRelease(fd);
      setAppRelease(updated);
      setApkFile(null);
      setApkNotes("");
      if (typeof updated.version_code === "number") {
        setApkVersionCode(String(updated.version_code + 1));
      }
      notify(`APK v${updated.version_name} uploaded & published to website!`, "success");
    } catch (err) {
      notify(err instanceof Error ? err.message : "APK upload failed.", "error");
    } finally {
      setUploadingApk(false);
    }
  }

  async function handleSendTestEmail(e: React.FormEvent) {
    e.preventDefault();
    setSendingTestEmail(true);
    try {
      const res = await sendAdminTestEmail(testEmailTo.trim() || undefined);
      notify(res.message, res.sent ? "success" : "error");
    } catch (err) {
      notify(err instanceof Error ? err.message : "Test email failed.", "error");
    } finally {
      setSendingTestEmail(false);
    }
  }

  async function saveProfile(e: React.FormEvent) {
    e.preventDefault();
    setSavingProfile(true);
    try {
      await updateAdminMe({
        full_name: fullName.trim(),
        phone: phone.trim() || null,
        preferred_language: preferredLanguage,
        district: district.trim() || null,
        state: stateName.trim() || null,
      });
      notify("Admin profile updated.", "success");
    } catch (err) {
      notify(err instanceof Error ? err.message : "Profile update failed.", "error");
    } finally {
      setSavingProfile(false);
    }
  }

  async function changePassword(e: React.FormEvent) {
    e.preventDefault();
    if (newPassword.length < 8) {
      notify("New password must be at least 8 characters.", "error");
      return;
    }
    if (newPassword !== confirmPassword) {
      notify("Passwords do not match.", "error");
      return;
    }
    setSavingPassword(true);
    try {
      await updateAdminPassword(newPassword);
      setNewPassword("");
      setConfirmPassword("");
      notify("Password updated successfully.", "success");
    } catch (err) {
      notify(err instanceof Error ? err.message : "Password update failed.", "error");
    } finally {
      setSavingPassword(false);
    }
  }

  function exportSettingsSnapshot() {
    if (!snapshot) return;
    const blob = new Blob([JSON.stringify(snapshot.settings, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `cropdoctor-platform-settings-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    notify("Settings JSON snapshot exported.", "success");
  }

  const activeCategoryKey = activeNav.isConfigurableCategory ? (activeNav.id as SettingsCategoryKey) : null;
  const fieldsForActive = activeCategoryKey
    ? (CATEGORY_FIELDS[activeCategoryKey] ?? []).filter((f) => {
        const q = searchQuery.trim().toLowerCase();
        if (!q) return true;
        return (
          f.label.toLowerCase().includes(q) ||
          f.description.toLowerCase().includes(q) ||
          f.key.toLowerCase().includes(q) ||
          activeNav.label.toLowerCase().includes(q)
        );
      })
    : [];

  return (
    <AdminShell>
      {/* TOP CONTROL CENTER HEADER */}
      <div className="card" style={{ marginBottom: 16, display: "grid", gap: 14 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: 12 }}>
          <div>
            <h1 style={{ margin: 0, fontSize: "1.6rem" }}>Platform Settings Control Center</h1>
            <p className="muted" style={{ margin: "4px 0 0" }}>
              Manage your CropDoctor AI platform. Changes are validated server-side and audited.
            </p>
          </div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
            {snapshot && (
              <span className="pill">
                Store: {snapshot.storage_backend === "supabase" ? "Supabase DB" : "Local Persistence"}
              </span>
            )}
            {snapshot?.last_updated_at && (
              <span className="pill">
                Updated: {new Date(snapshot.last_updated_at).toLocaleString()}
              </span>
            )}
          </div>
        </div>

        <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center", justifyContent: "space-between" }}>
          <input
            className="input"
            placeholder="Search settings by name, key, or description…"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            style={{ flex: "1 1 280px", maxWidth: 460 }}
          />
          {activeNav.isConfigurableCategory && (
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
              {isDirty && <span className="pill" style={{ background: "#fef3c7", color: "#92400e" }}>Unsaved changes</span>}
              <button
                type="button"
                className="btn-outline btn-sm"
                disabled={!isDirty || savingCategory}
                onClick={handleDiscard}
              >
                Discard
              </button>
              <button
                type="button"
                className="btn-outline btn-sm"
                disabled={savingCategory}
                onClick={() => setConfirmResetCat(activeNav.id as SettingsCategoryKey)}
              >
                Reset Category
              </button>
              <button
                type="button"
                className="btn btn-sm"
                disabled={!isDirty || savingCategory}
                onClick={handleSaveClick}
              >
                {savingCategory ? "Saving…" : "Save Changes"}
              </button>
            </div>
          )}
        </div>
      </div>

      {/* MAIN RESPONSIVE 2-COLUMN CONTROL CENTER */}
      <div style={{ display: "grid", gridTemplateColumns: "minmax(230px, 270px) minmax(0, 1fr)", gap: 16, alignItems: "start" }}>
        {/* LEFT NAVIGATION */}
        <aside className="card" style={{ padding: 10, display: "grid", gap: 4 }}>
          {filteredSections.map((sec) => {
            const isActive = sec.id === activeSection;
            return (
              <button
                key={sec.id}
                type="button"
                onClick={() => setActiveSection(sec.id)}
                style={{
                  textAlign: "left",
                  padding: "9px 12px",
                  borderRadius: 10,
                  border: "none",
                  cursor: "pointer",
                  background: isActive ? "var(--primary-soft)" : "transparent",
                  color: isActive ? "var(--primary)" : "var(--text)",
                  fontWeight: isActive ? 700 : 500,
                  fontSize: "0.88rem",
                }}
              >
                {sec.label}
              </button>
            );
          })}
          {filteredSections.length === 0 && (
            <p className="muted" style={{ padding: 10, margin: 0, fontSize: "0.85rem" }}>
              No matching settings found.
            </p>
          )}
        </aside>

        {/* RIGHT WORKSPACE */}
        <div style={{ display: "grid", gap: 16 }}>
          <div className="card">
            <h2 style={{ margin: "0 0 4px", fontSize: "1.2rem" }}>{activeNav.label}</h2>
            <p className="muted" style={{ margin: 0, fontSize: "0.9rem" }}>{activeNav.description}</p>
          </div>

          {loadingSettings ? (
            <div className="card">Loading platform settings…</div>
          ) : (
            <>
              {/* CONFIGURABLE CATEGORY FIELDS */}
              {activeCategoryKey && snapshot && (
                <div style={{ display: "grid", gap: 10 }}>
                  {fieldsForActive.map((field) => (
                    <SettingsField
                      key={field.key}
                      def={field}
                      value={(drafts[activeCategoryKey] ?? {})[field.key]}
                      defaultValue={(snapshot.defaults[activeCategoryKey] ?? {})[field.key]}
                      onChange={(nextVal) =>
                        setDrafts((prev) => ({
                          ...prev,
                          [activeCategoryKey]: {
                            ...(prev[activeCategoryKey] ?? {}),
                            [field.key]: nextVal,
                          },
                        }))
                      }
                      onResetKey={() => void handleResetKey(activeCategoryKey, field.key)}
                    />
                  ))}
                </div>
              )}

              {/* EXTRA LIVE PANELS BY SECTION */}
              {activeSection === "android" && (
                <div className="card">
                  <h3 style={{ marginTop: 0 }}>Android App Release (Website APK Upload)</h3>
                  <p className="muted" style={{ marginBottom: 12 }}>
                    Upload a signed <code>.apk</code> file. The public website Download button immediately serves this APK.
                  </p>
                  {appRelease?.available ? (
                    <div className="card" style={{ background: "#f7faf7", marginBottom: 14, padding: 12, fontSize: "0.86rem" }}>
                      <div>
                        <strong>Active Release:</strong> v{appRelease.version_name} (Build {appRelease.version_code}) ·{" "}
                        {appRelease.size_bytes ? `${(appRelease.size_bytes / (1024 * 1024)).toFixed(2)} MB` : "—"}
                      </div>
                      <div className="muted" style={{ marginTop: 4, wordBreak: "break-all" }}>
                        File: <code>{appRelease.download_filename}</code>
                        {appRelease.sha256 ? ` · SHA-256: ${appRelease.sha256.slice(0, 16)}…` : ""}
                      </div>
                    </div>
                  ) : (
                    <p className="muted">No APK currently uploaded.</p>
                  )}
                  <form onSubmit={handleApkUpload} style={{ display: "grid", gap: 10 }}>
                    <input
                      type="file"
                      accept=".apk,application/vnd.android.package-archive"
                      className="input"
                      onChange={(e) => setApkFile(e.target.files?.[0] ?? null)}
                      required
                    />
                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                      <input className="input" value={apkVersionName} onChange={(e) => setApkVersionName(e.target.value)} placeholder="Version Name (e.g. 0.9.1)" required />
                      <input className="input" type="number" min={1} value={apkVersionCode} onChange={(e) => setApkVersionCode(e.target.value)} placeholder="Version Code" required />
                    </div>
                    <input className="input" value={apkNotes} onChange={(e) => setApkNotes(e.target.value)} placeholder="Release notes (optional)" />
                    <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                      <button type="submit" className="btn btn-sm" disabled={uploadingApk}>
                        {uploadingApk ? "Uploading APK…" : "Upload & Publish APK"}
                      </button>
                      {appRelease?.available && (
                        <a href="/download/cropdoctor-ai-latest.apk" download={appRelease.download_filename || "cropdoctor-ai-latest.apk"} className="btn-outline btn-sm">
                          Test Download
                        </a>
                      )}
                    </div>
                  </form>
                </div>
              )}

              {activeSection === "ai" && systemStatus && (
                <div className="card">
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
                    <h3 style={{ margin: 0 }}>Live AI Provider Status</h3>
                    <button type="button" className="btn-outline btn-sm" disabled={loadingStatus} onClick={() => void refreshSystemStatus()}>
                      {loadingStatus ? "Checking…" : "Refresh Diagnostics"}
                    </button>
                  </div>
                  <div className="grid" style={{ marginTop: 12 }}>
                    <div><span className="muted">Configured</span><div style={{ fontWeight: 700 }}>{systemStatus.ai.configured ? "Yes" : "No"}</div></div>
                    <div><span className="muted">Reachable</span><div style={{ fontWeight: 700 }}>{systemStatus.ai.reachable ? "Online" : "Offline"}</div></div>
                    <div><span className="muted">Model</span><div><code>{systemStatus.ai.model}</code></div></div>
                    <div><span className="muted">Latency</span><div style={{ fontWeight: 700 }}>{systemStatus.ai.latency_ms !== null ? `${systemStatus.ai.latency_ms} ms` : "—"}</div></div>
                  </div>
                </div>
              )}

              {activeSection === "notifications" && systemStatus && (
                <div className="card">
                  <h3 style={{ marginTop: 0 }}>FCM Push Configuration Status</h3>
                  <div className="grid">
                    <div><span className="muted">FCM Configured</span><div style={{ fontWeight: 700 }}>{systemStatus.fcm.configured ? "Yes (Server Env)" : "Not Configured"}</div></div>
                    <div><span className="muted">Project ID</span><div><code>{systemStatus.fcm.project_id ?? "—"}</code></div></div>
                  </div>
                  <p className="muted" style={{ marginBottom: 0, marginTop: 10, fontSize: "0.84rem" }}>
                    Firebase service-account credentials remain strictly in server environment variables and are never exposed to the browser.
                  </p>
                </div>
              )}

              {activeSection === "email" && (
                <div className="card">
                  <h3 style={{ marginTop: 0 }}>SMTP Connection &amp; Live Email Test</h3>
                  {systemStatus && (
                    <div className="grid" style={{ marginBottom: 14 }}>
                      <div><span className="muted">SMTP Configured</span><div style={{ fontWeight: 700 }}>{systemStatus.email.smtp_configured ? "Yes" : "No"}</div></div>
                      <div><span className="muted">SMTP Host</span><div><code>{systemStatus.email.smtp_host ?? "—"}:{systemStatus.email.smtp_port}</code></div></div>
                      <div><span className="muted">From Email</span><div><code>{systemStatus.email.from_email ?? "—"}</code></div></div>
                    </div>
                  )}
                  <form onSubmit={handleSendTestEmail} style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                    <input
                      type="email"
                      className="input"
                      placeholder="Recipient email (optional, defaults to admin email)"
                      value={testEmailTo}
                      onChange={(e) => setTestEmailTo(e.target.value)}
                      style={{ flex: "1 1 240px" }}
                    />
                    <button type="submit" className="btn btn-sm" disabled={sendingTestEmail}>
                      {sendingTestEmail ? "Sending…" : "Send Test Email"}
                    </button>
                  </form>
                </div>
              )}

              {activeSection === "database" && (
                <div className="card">
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8, marginBottom: 12 }}>
                    <h3 style={{ margin: 0 }}>Live Database &amp; Storage Telemetry</h3>
                    <button type="button" className="btn-outline btn-sm" disabled={loadingStatus} onClick={() => void refreshSystemStatus()}>
                      {loadingStatus ? "Checking…" : "Run Health Check"}
                    </button>
                  </div>
                  {systemStatus ? (
                    <div className="grid">
                      <div><span className="muted">PostgreSQL</span><div style={{ fontWeight: 700 }}>{systemStatus.database.connected ? "Connected" : "Error"}</div></div>
                      <div><span className="muted">Farmers</span><div style={{ fontWeight: 700 }}>{systemStatus.database.total_farmers}</div></div>
                      <div><span className="muted">Farms</span><div style={{ fontWeight: 700 }}>{systemStatus.database.total_farms}</div></div>
                      <div><span className="muted">Crops</span><div style={{ fontWeight: 700 }}>{systemStatus.database.total_crops}</div></div>
                      <div><span className="muted">Scans</span><div style={{ fontWeight: 700 }}>{systemStatus.database.total_scans}</div></div>
                      <div><span className="muted">Scans Bucket</span><div><code>{systemStatus.storage.scans_bucket}</code></div></div>
                    </div>
                  ) : (
                    <p className="muted">Status unavailable.</p>
                  )}
                </div>
              )}

              {activeSection === "history" && (
                <div className="card" style={{ display: "grid", gap: 12 }}>
                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                    <input className="input" placeholder="Search key or admin…" value={histQuery} onChange={(e) => setHistQuery(e.target.value)} style={{ flex: "1 1 200px" }} />
                    <select className="input" value={histCatFilter} onChange={(e) => setHistCatFilter(e.target.value)} style={{ width: 160 }}>
                      <option value="">All Categories</option>
                      {SETTINGS_NAV_SECTIONS.filter((s) => s.isConfigurableCategory).map((s) => (
                        <option key={s.id} value={s.id}>{s.label}</option>
                      ))}
                    </select>
                    <select className="input" value={histActionFilter} onChange={(e) => setHistActionFilter(e.target.value)} style={{ width: 160 }}>
                      <option value="">All Actions</option>
                      <option value="update">Update</option>
                      <option value="reset_category">Reset Category</option>
                      <option value="reset_key">Reset Key</option>
                    </select>
                    <button type="button" className="btn-outline btn-sm" onClick={() => void loadHistory()}>
                      Refresh
                    </button>
                  </div>
                  {loadingHistory ? (
                    <p>Loading settings history…</p>
                  ) : historyItems.length === 0 ? (
                    <p className="muted">No settings changes recorded yet.</p>
                  ) : (
                    <div style={{ overflowX: "auto" }}>
                      <table className="table" style={{ width: "100%", borderCollapse: "collapse" }}>
                        <thead>
                          <tr>
                            <th align="left">Timestamp</th>
                            <th align="left">Category / Key</th>
                            <th align="left">Action</th>
                            <th align="left">Previous → New</th>
                            <th align="left">Admin</th>
                          </tr>
                        </thead>
                        <tbody>
                          {historyItems.map((h) => (
                            <tr key={h.id}>
                              <td style={{ fontSize: "0.8rem" }}>{new Date(h.created_at).toLocaleString()}</td>
                              <td><code>{h.category}.{h.key}</code></td>
                              <td><span className="pill">{h.action}</span></td>
                              <td style={{ fontSize: "0.8rem", maxWidth: 260, wordBreak: "break-word" }}>
                                <code>{JSON.stringify(h.previous_value)}</code> → <code>{JSON.stringify(h.new_value)}</code>
                              </td>
                              <td style={{ fontSize: "0.82rem" }}>{h.admin_email ?? h.admin_id ?? "—"}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}

              {activeSection === "backup" && (
                <div className="card" style={{ display: "grid", gap: 12 }}>
                  <h3 style={{ margin: 0 }}>Configuration Export &amp; Recovery</h3>
                  <p className="muted" style={{ margin: 0 }}>
                    Export all non-secret platform settings as a JSON snapshot. Database backups are managed safely via Supabase Point-in-Time Recovery / automated backups; no destructive reset action is exposed here.
                  </p>
                  <div>
                    <button type="button" className="btn btn-sm" onClick={exportSettingsSnapshot}>
                      Export Settings Snapshot (JSON)
                    </button>
                  </div>
                </div>
              )}

              {activeSection === "account" && (
                <div className="grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(290px, 1fr))" }}>
                  <form className="card" onSubmit={saveProfile} style={{ display: "grid", gap: 10 }}>
                    <h3 style={{ margin: 0 }}>Super Admin Profile</h3>
                    <input className="input" value={email} disabled />
                    <input className="input" value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Full Name" required />
                    <input className="input" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Phone" />
                    <select className="input" value={preferredLanguage} onChange={(e) => setPreferredLanguage(e.target.value as LanguageCode)}>
                      <option value="en">English (en)</option>
                      <option value="mr">Marathi (mr)</option>
                      <option value="hi">Hindi (hi)</option>
                    </select>
                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                      <input className="input" value={district} onChange={(e) => setDistrict(e.target.value)} placeholder="District" />
                      <input className="input" value={stateName} onChange={(e) => setStateName(e.target.value)} placeholder="State" />
                    </div>
                    <button type="submit" className="btn btn-sm" disabled={savingProfile}>
                      {savingProfile ? "Saving…" : "Save Profile"}
                    </button>
                  </form>

                  <form className="card" onSubmit={changePassword} style={{ display: "grid", gap: 10, alignContent: "start" }}>
                    <h3 style={{ margin: 0 }}>Change Password</h3>
                    <input type="password" className="input" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} placeholder="New password (min 8 chars)" minLength={8} required />
                    <input type="password" className="input" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} placeholder="Confirm password" minLength={8} required />
                    <button type="submit" className="btn btn-sm" disabled={savingPassword}>
                      {savingPassword ? "Updating…" : "Update Password"}
                    </button>
                    <p className="muted" style={{ margin: 0, fontSize: "0.8rem" }}>
                      API Base: <code>{API_BASE_URL}</code>
                    </p>
                  </form>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* CONFIRMATION DIALOGS */}
      <ConfirmDialog
        open={Boolean(confirmResetCat)}
        title="Reset Category to Defaults"
        message={`Reset all settings in "${confirmResetCat ?? ""}" back to their default values? This action is recorded in Settings History.`}
        confirmLabel="Reset to Defaults"
        danger
        onConfirm={() => {
          if (confirmResetCat) void handleResetCategory(confirmResetCat);
        }}
        onCancel={() => setConfirmResetCat(null)}
      />

      <ConfirmDialog
        open={confirmMaintenanceSave}
        title="Enable Maintenance Mode?"
        message="Enabling Maintenance Mode will pause farmer write operations (HTTP 503) while keeping Super Admin access active. Continue?"
        confirmLabel="Confirm & Save"
        danger
        onConfirm={() => {
          setConfirmMaintenanceSave(false);
          if (activeCategoryKey) void performSaveCategory(activeCategoryKey);
        }}
        onCancel={() => setConfirmMaintenanceSave(false)}
      />
    </AdminShell>
  );
}
