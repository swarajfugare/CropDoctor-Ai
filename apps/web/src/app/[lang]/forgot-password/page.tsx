"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { FormEvent, useState } from "react";
import { isLocale, Locale } from "@/lib/i18n";
import { webForgotPassword } from "@/lib/webAuth";

export default function WebForgotPasswordPage() {
  const params = useParams<{ lang: string }>();
  const lang: Locale = params?.lang && isLocale(params.lang) ? params.lang : "mr";
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (loading) return;
    setError(null);
    setMessage(null);
    setLoading(true);
    try {
      setMessage(await webForgotPassword(email.trim().toLowerCase()));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to send reset email.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="section">
      <div className="container" style={{ maxWidth: 440 }}>
        <div className="card" style={{ padding: 28 }}>
          <h1 style={{ margin: "0 0 8px", fontSize: "1.55rem" }}>
            {lang === "mr" ? "पासवर्ड रीसेट" : lang === "hi" ? "पासवर्ड रीसेट" : "Reset Password"}
          </h1>
          <p className="muted" style={{ margin: "0 0 18px", fontSize: "0.92rem" }}>
            {lang === "mr"
              ? "तुमचा नोंदणीकृत ईमेल पत्ता टाका."
              : lang === "hi"
                ? "अपना पंजीकृत ईमेल पता दर्ज करें।"
                : "Enter your registered email address to receive a password reset link."}
          </p>

          {error && (
            <div className="notice" style={{ background: "#fef2f2", borderColor: "#fecaca", color: "#991b1b", marginBottom: 14 }}>
              {error}
            </div>
          )}
          {message && (
            <div className="notice" style={{ marginBottom: 14 }}>
              {message}
            </div>
          )}

          <form onSubmit={onSubmit} style={{ display: "grid", gap: 14 }}>
            <input
              className="input"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="farmer@example.com"
            />
            <button className="btn" type="submit" disabled={loading}>
              {loading ? "Sending…" : lang === "mr" ? "रीसेट लिंक पाठवा" : lang === "hi" ? "रीसेट लिंक भेजें" : "Send Reset Link"}
            </button>
          </form>

          <p style={{ marginTop: 16, marginBottom: 0, textAlign: "center" }}>
            <Link href={`/${lang}/login`} style={{ color: "var(--primary)", fontWeight: 600 }}>
              ← {lang === "mr" ? "लॉगिनवर परत जा" : lang === "hi" ? "लॉगिन पर वापस जाएं" : "Back to Sign In"}
            </Link>
          </p>
        </div>
      </div>
    </section>
  );
}
