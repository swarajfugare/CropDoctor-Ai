"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { AdminShell } from "@/components/AdminShell";
import { DiseaseForm } from "@/components/DiseaseForm";
import {
  AdminDiseaseItem,
  fetchAdminDiseaseDetail,
  updateAdminDisease,
} from "@/lib/adminApi";

export default function DiseaseDetailPage() {
  const params = useParams<{ id: string }>();
  const diseaseId = params?.id ?? "";
  const [item, setItem] = useState<AdminDiseaseItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!diseaseId) return;
    setLoading(true);
    setError(null);
    fetchAdminDiseaseDetail(diseaseId)
      .then(setItem)
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load entry."))
      .finally(() => setLoading(false));
  }, [diseaseId]);

  return (
    <AdminShell>
      <div style={{ marginBottom: 14 }}>
        <Link className="link-primary" href="/diseases">
          ← Back to Disease Knowledge
        </Link>
      </div>

      <h1 style={{ margin: "0 0 12px" }}>Edit Disease Knowledge</h1>

      {error && <div className="error">{error}</div>}
      {savedMsg && (
        <div
          className="card"
          style={{
            background: "var(--primary-soft)",
            borderColor: "var(--primary)",
            marginBottom: 14,
          }}
        >
          {savedMsg}
        </div>
      )}

      {loading ? (
        <div className="card">
          <div className="skeleton" style={{ width: "40%" }} />
          <div className="skeleton" style={{ width: "85%" }} />
        </div>
      ) : item ? (
        <DiseaseForm
          initial={item}
          submitLabel="Save Changes"
          onSubmit={async (payload) => {
            setSavedMsg(null);
            const updated = await updateAdminDisease(item.id, payload);
            setItem(updated);
            setSavedMsg("Changes saved and recorded in the admin audit log.");
          }}
        />
      ) : null}
    </AdminShell>
  );
}
