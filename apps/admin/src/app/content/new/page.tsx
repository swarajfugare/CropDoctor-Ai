"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { AdminShell } from "@/components/AdminShell";
import { BlogForm } from "@/components/BlogForm";
import { createAdminBlog } from "@/lib/adminApi";

export default function NewContentPage() {
  const router = useRouter();

  return (
    <AdminShell>
      <div style={{ marginBottom: 14 }}>
        <Link className="link-primary" href="/content">
          ← Back to Blog &amp; Content
        </Link>
      </div>
      <h1 style={{ margin: "0 0 12px" }}>New Educational Article</h1>
      <BlogForm
        submitLabel="Create Article"
        onSubmit={async (payload) => {
          const created = await createAdminBlog(payload);
          router.push(`/content/${created.id}`);
        }}
      />
    </AdminShell>
  );
}
