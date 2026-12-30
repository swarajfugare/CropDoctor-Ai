"use client";

import { AdminShell } from "@/components/AdminShell";
import { API_BASE_URL } from "@/lib/adminApi";

export default function SettingsPage() {
  return (
    <AdminShell>
      <h1 style={{ marginTop: 0 }}>Settings & Security Posture</h1>
      <div className="card">
        <h3>Backend API Endpoint</h3>
        <p>{API_BASE_URL}</p>
        <h3>Security Rules Active</h3>
        <ul>
          <li>Server-side Super Admin verification on every <code>/api/v1/admin/*</code> endpoint.</li>
          <li>No <code>SUPABASE_SERVICE_ROLE_KEY</code> present in frontend bundle.</li>
          <li>Public admin registration disabled.</li>
          <li>Destructive operations disabled in Phase 6.1 foundation.</li>
        </ul>
      </div>
    </AdminShell>
  );
}
