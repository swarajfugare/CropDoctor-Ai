"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { AdminShell } from "@/components/AdminShell";
import { DiseaseForm } from "@/components/DiseaseForm";
import { createAdminDisease } from "@/lib/adminApi";

export default function NewDiseasePage() {
  const router = useRouter();

  return (
    <AdminShell>
      <div style={{ marginBottom: 14 }}>
        <Link className="link-primary" href="/diseases">
          ← Back to Disease Knowledge
        </Link>
      </div>
      <h1 style={{ margin: "0 0 12px" }}>New Disease Knowledge Entry</h1>
      <DiseaseForm
        submitLabel="Create Entry"
        onSubmit={async (payload) => {
          const created = await createAdminDisease(payload);
          router.push(`/diseases/${created.id}`);
        }}
      />
    </AdminShell>
  );
}
