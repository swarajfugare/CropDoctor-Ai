"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { FormEvent, useEffect, useState } from "react";
import { isLocale, Locale } from "@/lib/i18n";
import { clearWebSession, ensureFreshWebSession, webLogin } from "@/lib/webAuth";

const COPY: Record<
  Locale,
  {
    title: string;
    subtitle: string;
    email: string;
    password: string;
    show: string;
    hide: string;
    submit: string;
    submitting: string;
    forgot: string;
    noAccount: string;
    signup: string;
  }
> = {
  mr: {
    title: "शेतकरी लॉगिन",
    subtitle: "तुमचा ईमेल आणि पासवर्ड वापरून CropDoctor AI डॅशबोर्डमध्ये प्रवेश करा.",
    email: "ईमेल पत्ता *",
    password: "पासवर्ड *",
    show: "पहा",
    hide: "लपवा",
    submit: "लॉगिन करा",
    submitting: "लॉगिन होत आहे…",
    forgot: "पासवर्ड विसरलात?",
    noAccount: "नवीन खाते तयार करायचे आहे का?",
    signup: "नोंदणी करा",
  },
  hi: {
    title: "किसान लॉगिन",
    subtitle: "अपने ईमेल और पासवर्ड से CropDoctor AI डैशबोर्ड में सीधे लॉगिन करें।",
    email: "ईमेल पता *",
    password: "पासवर्ड *",
    show: "दिखाएं",
    hide: "छिपाएं",
    submit: "लॉगिन करें",
    submitting: "लॉगिन हो रहा है…",
    forgot: "पासवर्ड भूल गए?",
    noAccount: "नया खाता बनाना है?",
    signup: "खाता बनाएं",
  },
  en: {
    title: "Farmer Sign In",
    subtitle: "Sign in directly with your email and password to access your CropDoctor AI dashboard.",
    email: "Email Address *",
    password: "Password *",
    show: "Show",
    hide: "Hide",
    submit: "Sign In",
    submitting: "Signing in…",
    forgot: "Forgot password?",
    noAccount: "New to CropDoctor AI?",
    signup: "Create Account",
  },
};

export default function WebLoginPage() {
  const params = useParams<{ lang: string }>();
  const router = useRouter();
  const lang: Locale = params?.lang && isLocale(params.lang) ? params.lang : "mr";
  const t = COPY[lang];

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const active = await ensureFreshWebSession();
      if (!cancelled && active) {
        router.replace(`/${lang}/dashboard`);
      } else if (!cancelled) {
        clearWebSession();
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [lang, router]);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (loading) return;
    setError(null);
    setLoading(true);
    try {
      await webLogin({
        email: email.trim().toLowerCase(),
        password,
      });
      router.replace(`/${lang}/dashboard`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Invalid email or password. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="section">
      <div className="container" style={{ maxWidth: 440 }}>
        <div className="card" style={{ padding: 28 }}>
          <h1 style={{ margin: "0 0 8px", fontSize: "1.65rem" }}>{t.title}</h1>
          <p className="muted" style={{ margin: "0 0 20px", fontSize: "0.94rem" }}>
            {t.subtitle}
          </p>

          {error && (
            <div
              className="notice"
              style={{
                background: "#fef2f2",
                borderColor: "#fecaca",
                color: "#991b1b",
                marginBottom: 16,
              }}
            >
              {error}
            </div>
          )}

          <form onSubmit={onSubmit} style={{ display: "grid", gap: 14 }}>
            <label style={{ display: "grid", gap: 6 }}>
              <span style={{ fontSize: "0.88rem", fontWeight: 600 }}>{t.email}</span>
              <input
                className="input"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="farmer@example.com"
              />
            </label>

            <label style={{ display: "grid", gap: 6 }}>
              <span style={{ fontSize: "0.88rem", fontWeight: 600 }}>{t.password}</span>
              <div style={{ display: "flex", gap: 8 }}>
                <input
                  className="input"
                  type={showPass ? "text" : "password"}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  style={{ flex: 1 }}
                />
                <button
                  type="button"
                  className="btn-outline btn-sm"
                  onClick={() => setShowPass((v) => !v)}
                >
                  {showPass ? t.hide : t.show}
                </button>
              </div>
            </label>

            <div style={{ textAlign: "right" }}>
              <Link href={`/${lang}/forgot-password`} style={{ fontSize: "0.86rem", color: "var(--primary)" }}>
                {t.forgot}
              </Link>
            </div>

            <button className="btn" type="submit" disabled={loading} style={{ width: "100%" }}>
              {loading ? t.submitting : t.submit}
            </button>
          </form>

          <p className="muted" style={{ marginTop: 18, marginBottom: 0, textAlign: "center", fontSize: "0.9rem" }}>
            {t.noAccount}{" "}
            <Link href={`/${lang}/signup`} style={{ fontWeight: 600, color: "var(--primary)" }}>
              {t.signup}
            </Link>
          </p>
        </div>
      </div>
    </section>
  );
}
