"use client";

import { FormEvent, useState } from "react";
import { DICTIONARIES, Locale } from "@/lib/i18n";
import { API_BASE_URL } from "@/lib/publicApi";

export function ContactForm({ locale }: { locale: Locale }) {
  const t = DICTIONARIES[locale].contact;
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [website, setWebsite] = useState(""); // honeypot
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(false);

    const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim());
    if (
      name.trim().length < 2 ||
      !validEmail ||
      subject.trim().length < 2 ||
      message.trim().length < 10
    ) {
      setError(t.validationError);
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch(`${API_BASE_URL}/public/contact`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim(),
          subject: subject.trim(),
          message: message.trim(),
          language: locale,
          website,
        }),
      });
      if (res.status === 202 || res.ok) {
        setSuccess(true);
        setName("");
        setEmail("");
        setSubject("");
        setMessage("");
        setWebsite("");
        return;
      }
      if (res.status === 429) {
        setError(t.rateLimitedError);
        return;
      }
      if (res.status === 503) {
        setError(t.unavailableError);
        return;
      }
      setError(t.genericError);
    } catch {
      setError(t.genericError);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form
      className="card"
      onSubmit={onSubmit}
      noValidate
      style={{ display: "grid", gap: 14, maxWidth: 640 }}
    >
      {error && (
        <div className="notice" role="alert">
          {error}
        </div>
      )}
      {success && (
        <div
          className="card"
          role="status"
          style={{ background: "var(--primary-soft)", borderColor: "var(--primary)" }}
        >
          {t.successMessage}
        </div>
      )}

      {/* Hidden honeypot for spam protection */}
      <div style={{ position: "absolute", left: "-9999px" }} aria-hidden="true">
        <label htmlFor="contact-website">Website</label>
        <input
          id="contact-website"
          name="website"
          tabIndex={-1}
          autoComplete="off"
          value={website}
          onChange={(e) => setWebsite(e.target.value)}
        />
      </div>

      <label style={{ display: "grid", gap: 6 }}>
        <span className="muted">{t.name}</span>
        <input
          className="input"
          required
          maxLength={120}
          style={{ maxWidth: "100%" }}
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
      </label>

      <label style={{ display: "grid", gap: 6 }}>
        <span className="muted">{t.email}</span>
        <input
          className="input"
          type="email"
          required
          maxLength={160}
          style={{ maxWidth: "100%" }}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
      </label>

      <label style={{ display: "grid", gap: 6 }}>
        <span className="muted">{t.subject}</span>
        <input
          className="input"
          required
          maxLength={160}
          style={{ maxWidth: "100%" }}
          value={subject}
          onChange={(e) => setSubject(e.target.value)}
        />
      </label>

      <label style={{ display: "grid", gap: 6 }}>
        <span className="muted">{t.message}</span>
        <textarea
          className="input"
          rows={5}
          required
          maxLength={4000}
          style={{ maxWidth: "100%" }}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
        />
      </label>

      <div>
        <button className="btn" type="submit" disabled={submitting}>
          {submitting ? t.sending : t.submit}
        </button>
      </div>
    </form>
  );
}
