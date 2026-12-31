"use client";

import { useRouter } from "next/navigation";
import { FormEvent, useEffect, useState } from "react";
import { useAdminAuth } from "@/components/AdminAuthProvider";
import { signInAsAdmin } from "@/lib/adminApi";
import { resolveSafeAdminRedirect } from "@/lib/adminRoutes";

function readReturnToFromLocation(): string | null {
  if (typeof window === "undefined") return null;
  return new URLSearchParams(window.location.search).get("returnTo");
}

export default function LoginPage() {
  const router = useRouter();
  const { admin, checking, setVerifiedAdmin } = useAdminAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!checking && admin) {
      router.replace(resolveSafeAdminRedirect(readReturnToFromLocation()));
    }
  }, [admin, checking, router]);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const me = await signInAsAdmin(email.trim(), password);
      setVerifiedAdmin(me);
      router.replace(resolveSafeAdminRedirect(readReturnToFromLocation()));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sign in failed.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 24 }}>
      <form className="card" style={{ width: "100%", maxWidth: 400 }} onSubmit={onSubmit}>
        <h1 style={{ margin: "0 0 6px", fontSize: "1.4rem", color: "var(--primary)" }}>
          CropDoctor AI Admin
        </h1>
        <p style={{ margin: "0 0 20px", color: "var(--muted)", fontSize: "0.9rem" }}>
          Authorized Super Admin sign-in only. Public registration is disabled.
        </p>
        {error && <div className="error">{error}</div>}
        <label style={{ display: "block", marginBottom: 12 }}>
          <div style={{ fontSize: "0.85rem", marginBottom: 4 }}>Email</div>
          <input
            className="input"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </label>
        <label style={{ display: "block", marginBottom: 18 }}>
          <div style={{ fontSize: "0.85rem", marginBottom: 4 }}>Password</div>
          <input
            className="input"
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </label>
        <button className="btn" style={{ width: "100%" }} disabled={loading} type="submit">
          {loading ? "Verifying…" : "Sign In"}
        </button>
      </form>
    </div>
  );
}
