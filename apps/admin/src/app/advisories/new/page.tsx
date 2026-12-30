"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { AdminShell } from "@/components/AdminShell";
import { AdvisoryForm } from "@/components/AdvisoryForm";
import { createAdminAdvisory } from "@/lib/adminApi";

export default function NewAdvisoryPage() {
  const router = useRouter();

  return (
    <AdminShell>
      <div style={{ marginBottom: 14 }}>
        <Link className="link-primary" href="/advisories">
          ← Back to Advisory Management
        </Link>
      </div>
      <h1 style={{ margin: "0 0 12px" }}>New Agricultural Advisory</h1>
      <AdvisoryForm
        submitLabel="Create Advisory"
        onSubmit={async (payload) => {
          const created = await createAdminAdvisory(payload);
          router.push(`/advisories/${created.id}`);
        }}
      />
    </AdminShell>
  );
}
