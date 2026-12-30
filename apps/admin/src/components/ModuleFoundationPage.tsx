"use client";

import { AdminShell } from "@/components/AdminShell";

export function ModuleFoundationPage({
  title,
  description,
  plannedEndpoint,
}: {
  title: string;
  description: string;
  plannedEndpoint: string;
}) {
  return (
    <AdminShell>
      <h1 style={{ marginTop: 0 }}>{title}</h1>
      <div className="card">
        <p style={{ marginTop: 0 }}>{description}</p>
        <p style={{ color: "var(--muted)", marginBottom: 0 }}>
          Foundation ready for Phase 6.2. Required server-verified API: <code>{plannedEndpoint}</code>.
          No mock data or destructive actions are enabled.
        </p>
      </div>
    </AdminShell>
  );
}
