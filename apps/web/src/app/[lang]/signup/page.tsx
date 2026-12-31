"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { FormEvent, useEffect, useState } from "react";
import { isLocale, Locale } from "@/lib/i18n";
import { loadWebSession, webSignup } from "@/lib/webAuth";

const COPY: Record<
  Locale,
  {
    title: string;
    subtitle: string;
    fullName: string;
    email: string;
    mobile: string;
    password: string;
    confirmPassword: string;
    show: string;
    hide: string;
    submit: string;
    submitting: string;
    haveAccount: string;
    login: string;
    forgot: string;
    mismatch: string;
  }
> = {
  mr: {
    title: "शेतकरी खाते तयार करा",
    subtitle: "ईमेल आणि पासवर्ड वापरून त्वरित खाते तयार करा — वेबसाइटवर OTP शिवाय प्रवेश.",
    fullName: "पूर्ण नाव *",
    email: "ईमेल पत्ता *",
    mobile: "मोबाईल नंबर (+91) *",
    password: "पासवर्ड (किमान ६ अक्षरे) *",
    confirmPassword: "पासवर्डची पुष्टी करा *",
    show: "पहा",
    hide: "लपवा",
    submit: "खाते तयार करा",
    submitting: "खाते तयार होत आहे…",
    haveAccount: "आधीच खाते आहे का?",
    login: "लॉगिन करा",
    forgot: "पासवर्ड विसरलात?",
    mismatch: "दोन्ही पासवर्ड जुळत नाहीत.",
  },
  hi: {
    title: "किसान खाता बनाएं",
    subtitle: "ईमेल और पासवर्ड से तुरंत खाता बनाएं — वेबसाइट पर बिना OTP के सीधे प्रवेश।",
    fullName: "पूरा नाम *",
    email: "ईमेल पता *",
    mobile: "मोबाइल नंबर (+91) *",
    password: "पासवर्ड (कम से कम 6 अक्षर) *",
    confirmPassword: "पासवर्ड की पुष्टि करें *",
    show: "दिखाएं",
    hide: "छिपाएं",
    submit: "खाता बनाएं",
    submitting: "खाता बन रहा है…",
    haveAccount: "पहले से खाता है?",
    login: "लॉगिन करें",
    forgot: "पासवर्ड भूल गए?",
    mismatch: "दोनों पासवर्ड मेल नहीं खाते।",
  },
  en: {
    title: "Create Farmer Account",
    subtitle: "Sign up directly with your email and password — instant website access without OTP.",
    fullName: "Full Name *",
    email: "Email Address *",
    mobile: "Mobile Number (+91) *",
    password: "Password (min 6 characters) *",
    confirmPassword: "Confirm Password *",
    show: "Show",
    hide: "Hide",
    submit: "Create Account",
    submitting: "Creating account…",
    haveAccount: "Already have an account?",
    login: "Sign In",
    forgot: "Forgot password?",
    mismatch: "Passwords do not match.",
  },
};

export default function WebSignupPage() {
  const params = useParams<{ lang: string }>();
  const router = useRouter();
  const lang: Locale = params?.lang && isLocale(params.lang) ? params.lang : "mr";
  const t = COPY[lang];

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [mobile, setMobile] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (loadWebSession()) {
      router.replace(`/${lang}/dashboard`);
    }
  }, [lang, router]);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (loading) return;
    setError(null);
    if (password !== confirmPassword) {
      setError(t.mismatch);
      return;
    }
    setLoading(true);
    try {
      await webSignup({
        full_name: fullName.trim(),
        email: email.trim().toLowerCase(),
        mobile_number: mobile.trim(),
        password,
        preferred_language: lang,
      });
      router.replace(`/${lang}/dashboard`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Signup failed.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="section">
      <div className="container" style={{ maxWidth: 480 }}>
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
              {error.toLowerCase().includes("already exist") && (
                <div style={{ marginTop: 10, display: "flex", gap: 10, flexWrap: "wrap" }}>
                  <Link className="btn-outline btn-sm" href={`/${lang}/login`}>
                    {t.login}
                  </Link>
                  <Link className="btn-outline btn-sm" href={`/${lang}/forgot-password`}>
                    {t.forgot}
                  </Link>
                </div>
              )}
            </div>
          )}

          <form onSubmit={onSubmit} style={{ display: "grid", gap: 14 }}>
            <label style={{ display: "grid", gap: 6 }}>
              <span style={{ fontSize: "0.88rem", fontWeight: 600 }}>{t.fullName}</span>
              <input
                className="input"
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="e.g., Ramesh Patil"
              />
            </label>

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
              <span style={{ fontSize: "0.88rem", fontWeight: 600 }}>{t.mobile}</span>
              <input
                className="input"
                type="tel"
                inputMode="tel"
                required
                value={mobile}
                onChange={(e) => setMobile(e.target.value)}
                placeholder="+91 9876543210"
              />
            </label>

            <label style={{ display: "grid", gap: 6 }}>
              <span style={{ fontSize: "0.88rem", fontWeight: 600 }}>{t.password}</span>
              <div style={{ display: "flex", gap: 8 }}>
                <input
                  className="input"
                  type={showPass ? "text" : "password"}
                  required
                  minLength={6}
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

            <label style={{ display: "grid", gap: 6 }}>
              <span style={{ fontSize: "0.88rem", fontWeight: 600 }}>{t.confirmPassword}</span>
              <input
                className="input"
                type={showPass ? "text" : "password"}
                required
                minLength={6}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
              />
            </label>

            <button className="btn" type="submit" disabled={loading} style={{ width: "100%", marginTop: 4 }}>
              {loading ? t.submitting : t.submit}
            </button>
          </form>

          <p className="muted" style={{ marginTop: 18, marginBottom: 0, textAlign: "center", fontSize: "0.9rem" }}>
            {t.haveAccount}{" "}
            <Link href={`/${lang}/login`} style={{ fontWeight: 600, color: "var(--primary)" }}>
              {t.login}
            </Link>
          </p>
        </div>
      </div>
    </section>
  );
}
