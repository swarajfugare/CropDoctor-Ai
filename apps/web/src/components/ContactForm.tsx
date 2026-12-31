"use client";

import { FormEvent, useState } from "react";
import { DICTIONARIES, Locale } from "@/lib/i18n";
import { API_BASE_URL } from "@/lib/publicApi";

type ContactCategory = "general" | "technical" | "feedback" | "collaboration";

const FORM_EXTRAS = {
  mr: {
    formTitle: "संदेश पाठवा",
    formSubtitle: "तुमचा प्रश्न, अभिप्राय किंवा सहकार्याची माहिती खाली भरा.",
    mobileLabel: "मोबाईल क्रमांक (ऐच्छिक)",
    mobilePlaceholder: "उदा. +91 98XXXXXXXX",
    categoryLabel: "चौकशीचा प्रकार",
    categories: {
      general: "सामान्य चौकशी",
      technical: "तांत्रिक मदत",
      feedback: "अभिप्राय व सूचना",
      collaboration: "सहकार्य व संशोधन",
    },
    namePlaceholder: "उदा. रमेश पाटील",
    emailPlaceholder: "name@example.com",
    subjectPlaceholder: "उदा. अँड्रॉइड अ‍ॅप मदत किंवा अभिप्राय",
    messagePlaceholder: "तुमचा संदेश किंवा प्रश्न सविस्तर लिहा (किमान १० अक्षरे)…",
    privacyHint: "तुमची माहिती केवळ तुमच्या संदेशाला उत्तर देण्यासाठी वापरली जाते.",
    duplicateError: "हा संदेश नुकताच पाठवला गेला आहे. कृपया थोड्या वेळाने पुन्हा प्रयत्न करा.",
    savedMessage: "तुमचा संदेश सुरक्षितपणे जतन केला गेला आहे. धन्यवाद!",
  },
  hi: {
    formTitle: "संदेश भेजें",
    formSubtitle: "अपना प्रश्न, सुझाव या सहयोग से जुड़ी जानकारी नीचे भरें।",
    mobileLabel: "मोबाइल नंबर (वैकल्पिक)",
    mobilePlaceholder: "उदा. +91 98XXXXXXXX",
    categoryLabel: "पूछताछ की श्रेणी",
    categories: {
      general: "सामान्य पूछताछ",
      technical: "तकनीकी सहायता",
      feedback: "फीडबैक और सुझाव",
      collaboration: "सहयोग और अनुसंधान",
    },
    namePlaceholder: "उदा. रमेश शर्मा",
    emailPlaceholder: "name@example.com",
    subjectPlaceholder: "उदा. ऐप सहायता या सुझाव",
    messagePlaceholder: "अपना संदेश या प्रश्न विस्तार से लिखें (कम से कम 10 अक्षर)…",
    privacyHint: "आपकी जानकारी केवल आपके संदेश का उत्तर देने के लिए उपयोग की जाती है।",
    duplicateError: "यह संदेश अभी भेजा जा चुका है। कृपया कुछ समय बाद पुनः प्रयास करें।",
    savedMessage: "आपका संदेश सफलतापूर्वक सहेजा गया है। धन्यवाद!",
  },
  en: {
    formTitle: "Send a Message",
    formSubtitle: "Fill out the form below for questions, feedback, or collaboration enquiries.",
    mobileLabel: "Mobile Number (Optional)",
    mobilePlaceholder: "e.g. +91 98XXXXXXXX",
    categoryLabel: "Enquiry Category",
    categories: {
      general: "General Enquiries",
      technical: "Technical Support",
      feedback: "Platform Feedback",
      collaboration: "Collaboration Enquiries",
    },
    namePlaceholder: "e.g. Ramesh Patil",
    emailPlaceholder: "name@example.com",
    subjectPlaceholder: "e.g. Android app support or feedback",
    messagePlaceholder: "Write your message or question in detail (minimum 10 characters)…",
    privacyHint: "Your details are used solely to respond to your enquiry.",
    duplicateError: "This exact message was already submitted recently. Please wait before resending.",
    savedMessage: "Your message has been saved and received by our team. Thank you!",
  },
} as const;

export function ContactForm({ locale }: { locale: Locale }) {
  const t = DICTIONARIES[locale].contact;
  const ex = FORM_EXTRAS[locale];
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [mobileNumber, setMobileNumber] = useState("");
  const [category, setCategory] = useState<ContactCategory>("general");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [website, setWebsite] = useState(""); // honeypot
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (submitting) return;
    setError(null);
    setSuccess(false);

    const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim());
    const cleanedMobile = mobileNumber.trim();
    if (cleanedMobile && !/^[+\d\s()-]{7,20}$/.test(cleanedMobile)) {
      setError(t.validationError);
      return;
    }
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
          mobile_number: cleanedMobile,
          category,
          subject: subject.trim(),
          message: message.trim(),
          language: locale,
          website,
        }),
      });
      if (res.status === 201 || res.status === 202 || res.ok) {
        const body = (await res.json().catch(() => null)) as { status?: string } | null;
        if (body && (body.status === "saved" || body.status === "accepted")) {
          setSuccess(true);
          setName("");
          setEmail("");
          setMobileNumber("");
          setCategory("general");
          setSubject("");
          setMessage("");
          setWebsite("");
          return;
        }
      }
      if (res.status === 409) {
        setError(ex.duplicateError);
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
    <form className="card contact-form-card" onSubmit={onSubmit} noValidate>
      <div style={{ marginBottom: 4 }}>
        <h2 style={{ margin: "0 0 4px", fontSize: "1.4rem" }}>{ex.formTitle}</h2>
        <p className="muted" style={{ margin: 0 }}>{ex.formSubtitle}</p>
      </div>

      {error && (
        <div className="notice" role="alert">
          {error}
        </div>
      )}
      {success && (
        <div
          className="card"
          role="status"
          style={{ background: "var(--primary-soft)", borderColor: "var(--primary)", padding: 16 }}
        >
          <strong>{ex.savedMessage}</strong>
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

      <div className="contact-form-row">
        <label style={{ display: "grid", gap: 6 }}>
          <span className="label" style={{ marginBottom: 0 }}>{t.name} *</span>
          <input
            className="input"
            required
            maxLength={120}
            placeholder={ex.namePlaceholder}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </label>

        <label style={{ display: "grid", gap: 6 }}>
          <span className="label" style={{ marginBottom: 0 }}>{t.email} *</span>
          <input
            className="input"
            type="email"
            required
            maxLength={160}
            placeholder={ex.emailPlaceholder}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </label>
      </div>

      <div className="contact-form-row">
        <label style={{ display: "grid", gap: 6 }}>
          <span className="label" style={{ marginBottom: 0 }}>{ex.mobileLabel}</span>
          <input
            className="input"
            type="tel"
            maxLength={24}
            placeholder={ex.mobilePlaceholder}
            value={mobileNumber}
            onChange={(e) => setMobileNumber(e.target.value)}
          />
        </label>

        <label style={{ display: "grid", gap: 6 }}>
          <span className="label" style={{ marginBottom: 0 }}>{ex.categoryLabel}</span>
          <select
            className="input"
            value={category}
            onChange={(e) => setCategory(e.target.value as ContactCategory)}
          >
            {(Object.keys(ex.categories) as ContactCategory[]).map((key) => (
              <option key={key} value={key}>
                {ex.categories[key]}
              </option>
            ))}
          </select>
        </label>
      </div>

      <label style={{ display: "grid", gap: 6 }}>
        <span className="label" style={{ marginBottom: 0 }}>{t.subject} *</span>
        <input
          className="input"
          required
          maxLength={160}
          placeholder={ex.subjectPlaceholder}
          value={subject}
          onChange={(e) => setSubject(e.target.value)}
        />
      </label>

      <label style={{ display: "grid", gap: 6 }}>
        <span className="label" style={{ marginBottom: 0 }}>{t.message} *</span>
        <textarea
          className="input"
          rows={5}
          required
          maxLength={4000}
          placeholder={ex.messagePlaceholder}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
        />
      </label>

      <p className="muted" style={{ margin: 0, fontSize: "0.85rem" }}>{ex.privacyHint}</p>

      <div>
        <button className="btn contact-submit-btn" type="submit" disabled={submitting}>
          {submitting ? t.sending : t.submit}
        </button>
      </div>
    </form>
  );
}
