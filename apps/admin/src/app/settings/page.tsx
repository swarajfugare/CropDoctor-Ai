"use client";

import { useEffect, useRef, useState } from "react";
import { AdminShell } from "@/components/AdminShell";
import { useToast } from "@/components/ToastProvider";
import {
  API_BASE_URL,
  AdminAppRelease,
  AiDiagnosticsResult,
  LanguageCode,
  fetchAdminMe,
  fetchAiDiagnostics,
  getAdminAppRelease,
  updateAdminMe,
  updateAdminPassword,
  uploadAdminAppRelease,
} from "@/lib/adminApi";
import { invalidateAdminQueries } from "@/lib/adminQueryCache";
import { useAdminQuery } from "@/lib/useAdminQuery";

export default function SettingsPage() {
  const { notify } = useToast();
  const { data: me, isLoading: loading } = useAdminQuery("admin:me", fetchAdminMe, {
    staleTimeMs: 120_000,
    gcTimeMs: 600_000,
  });
  const hydratedRef = useRef(false);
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

  const [diag, setDiag] = useState<AiDiagnosticsResult | null>(null);
  const [checkingDiag, setCheckingDiag] = useState(false);

  const [appRelease, setAppRelease] = useState<AdminAppRelease | null>(null);
  const [apkFile, setApkFile] = useState<File | null>(null);
  const [apkVersionName, setApkVersionName] = useState("0.9.1");
  const [apkVersionCode, setApkVersionCode] = useState("2");
  const [apkNotes, setApkNotes] = useState("");
  const [uploadingApk, setUploadingApk] = useState(false);

  useEffect(() => {
    void getAdminAppRelease()
      .then((res) => {
        setAppRelease(res);
        if (res.version_name) setApkVersionName(res.version_name);
        if (typeof res.version_code === "number") setApkVersionCode(String(res.version_code + 1));
      })
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    if (me && !hydratedRef.current) {
      hydratedRef.current = true;
      setFullName(me.full_name);
      setPhone(me.phone ?? "");
      setPreferredLanguage(me.preferred_language ?? "en");
      setDistrict(me.district ?? "");
      setStateName(me.state ?? "");
      setEmail(me.email ?? "");
    }
  }, [me]);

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

  async function checkAi() {
    setCheckingDiag(true);
    try {
      const res = await fetchAiDiagnostics();
      setDiag(res);
      notify(res.reachable ? "AI endpoint reachable." : `AI status: ${res.error_code ?? "error"}`, res.reachable ? "success" : "error");
    } catch (err) {
      notify(err instanceof Error ? err.message : "Diagnostics failed.", "error");
    } finally {
      setCheckingDiag(false);
    }
  }

  async function handleApkUpload(e: React.FormEvent) {
    e.preventDefault();
    if (!apkFile) {
      notify("Please select a .apk file first.", "error");
      return;
    }
    if (!apkFile.name.toLowerCase().endsWith(".apk")) {
      notify("Only .apk files are supported.", "error");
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

  return (
    <AdminShell>
      <h1 style={{ marginTop: 0 }}>Settings &amp; Profile</h1>

      <div className="grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))" }}>
        <div className="card">
          <h2 style={{ marginTop: 0, fontSize: "1.1rem" }}>Super Admin Profile</h2>
          {loading ? (
            <p className="muted">Loading profile…</p>
          ) : (
            <form onSubmit={saveProfile} style={{ display: "grid", gap: 12 }}>
              <div>
                <label className="muted" htmlFor="admin-email">Email</label>
                <input id="admin-email" className="input" value={email} disabled />
              </div>
              <div>
                <label className="muted" htmlFor="admin-name">Full Name</label>
                <input
                  id="admin-name"
                  className="input"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  required
                />
              </div>
              <div>
                <label className="muted" htmlFor="admin-phone">Phone</label>
                <input
                  id="admin-phone"
                  className="input"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                />
              </div>
              <div>
                <label className="muted" htmlFor="admin-lang">Preferred Language</label>
                <select
                  id="admin-lang"
                  className="select"
                  style={{ width: "100%" }}
                  value={preferredLanguage}
                  onChange={(e) => setPreferredLanguage(e.target.value as LanguageCode)}
                >
                  <option value="en">English (en)</option>
                  <option value="hi">Hindi (hi)</option>
                  <option value="mr">Marathi (mr)</option>
                </select>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                <div>
                  <label className="muted" htmlFor="admin-district">District</label>
                  <input
                    id="admin-district"
                    className="input"
                    value={district}
                    onChange={(e) => setDistrict(e.target.value)}
                  />
                </div>
                <div>
                  <label className="muted" htmlFor="admin-state">State</label>
                  <input
                    id="admin-state"
                    className="input"
                    value={stateName}
                    onChange={(e) => setStateName(e.target.value)}
                  />
                </div>
              </div>
              <button type="submit" className="btn" disabled={savingProfile}>
                {savingProfile ? "Saving…" : "Save Profile"}
              </button>
            </form>
          )}
        </div>

        <div style={{ display: "grid", gap: 16, alignContent: "start" }}>
          <div className="card">
            <h2 style={{ marginTop: 0, fontSize: "1.1rem" }}>Change Password</h2>
            <form onSubmit={changePassword} style={{ display: "grid", gap: 12 }}>
              <div>
                <label className="muted" htmlFor="new-pw">New Password (min 8 chars)</label>
                <input
                  id="new-pw"
                  type="password"
                  className="input"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  minLength={8}
                  required
                />
              </div>
              <div>
                <label className="muted" htmlFor="confirm-pw">Confirm Password</label>
                <input
                  id="confirm-pw"
                  type="password"
                  className="input"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  minLength={8}
                  required
                />
              </div>
              <button type="submit" className="btn" disabled={savingPassword}>
                {savingPassword ? "Updating…" : "Update Password"}
              </button>
            </form>
          </div>

          <div className="card">
            <h2 style={{ marginTop: 0, fontSize: "1.1rem" }}>Android App Release (Website APK)</h2>
            <p className="muted" style={{ marginBottom: 12 }}>
              Upload a signed <code>.apk</code> file here. The public website Download button will immediately serve this APK.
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
                {appRelease.released_at && (
                  <div className="muted" style={{ marginTop: 2 }}>
                    Published: {new Date(appRelease.released_at).toLocaleString()}
                  </div>
                )}
              </div>
            ) : (
              <p className="muted" style={{ marginBottom: 12 }}>No APK currently uploaded.</p>
            )}
            <form onSubmit={handleApkUpload} style={{ display: "grid", gap: 10 }}>
              <div>
                <label className="muted" htmlFor="apk-file">Signed APK File (.apk) *</label>
                <input
                  id="apk-file"
                  type="file"
                  accept=".apk,application/vnd.android.package-archive"
                  className="input"
                  onChange={(e) => setApkFile(e.target.files?.[0] ?? null)}
                  required
                />
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                <div>
                  <label className="muted" htmlFor="apk-ver-name">Version Name *</label>
                  <input
                    id="apk-ver-name"
                    className="input"
                    value={apkVersionName}
                    onChange={(e) => setApkVersionName(e.target.value)}
                    placeholder="e.g. 0.9.1"
                    required
                  />
                </div>
                <div>
                  <label className="muted" htmlFor="apk-ver-code">Version Code *</label>
                  <input
                    id="apk-ver-code"
                    type="number"
                    min={1}
                    className="input"
                    value={apkVersionCode}
                    onChange={(e) => setApkVersionCode(e.target.value)}
                    required
                  />
                </div>
              </div>
              <div>
                <label className="muted" htmlFor="apk-notes">Release Notes (Optional)</label>
                <input
                  id="apk-notes"
                  className="input"
                  value={apkNotes}
                  onChange={(e) => setApkNotes(e.target.value)}
                  placeholder="What's new in this APK release"
                />
              </div>
              <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
                <button type="submit" className="btn" disabled={uploadingApk}>
                  {uploadingApk ? "Uploading APK…" : "Upload & Publish APK"}
                </button>
                {appRelease?.available && (
                  <a
                    href="/download/cropdoctor-ai-latest.apk"
                    download={appRelease.download_filename || "cropdoctor-ai-latest.apk"}
                    className="btn-outline btn-sm"
                  >
                    Test Download
                  </a>
                )}
              </div>
            </form>
          </div>

          <div className="card">
            <h2 style={{ marginTop: 0, fontSize: "1.1rem" }}>Backend &amp; Security Posture</h2>
            <p className="muted" style={{ marginBottom: 8 }}>
              API Endpoint: <code>{API_BASE_URL}</code>
            </p>
            <ul style={{ margin: "0 0 12px", paddingLeft: 18 }}>
              <li>Server-side Super Admin verification on every <code>/api/v1/admin/*</code> route.</li>
              <li>No service-role or Gemini API secrets exposed in browser bundles.</li>
              <li>Row-Level Security (RLS) enforced on all 14 PostgreSQL tables.</li>
              <li>Administrative mutations recorded in <code>admin_audit_log</code>.</li>
            </ul>
            <button
              type="button"
              className="btn-outline btn-sm"
              disabled={checkingDiag}
              onClick={checkAi}
            >
              {checkingDiag ? "Checking Gemini…" : "Check Gemini AI Diagnostics"}
            </button>
            {diag && (
              <div className="muted" style={{ marginTop: 10 }}>
                Model: <code>{diag.model ?? "—"}</code> | Reachable:{" "}
                <strong>{diag.reachable ? "Yes" : "No"}</strong> | Latency:{" "}
                {diag.latency_ms !== null ? `${diag.latency_ms}ms` : "—"}
              </div>
            )}
          </div>
        </div>
      </div>
    </AdminShell>
  );
}
