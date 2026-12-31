import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ContactForm } from "@/components/ContactForm";
import { DICTIONARIES, isLocale, SITE_URL } from "@/lib/i18n";

const CONTACT_COPY = {
  mr: {
    eyebrow: "संपर्क आणि सहकार्य",
    heroTitle: "एकत्र मिळून शेती अधिक सक्षम करूया",
    heroSubtitle:
      "CropDoctor AI व्यासपीठ, अँड्रॉइड अ‍ॅप, रोग ज्ञान संग्रह किंवा सहकार्याबाबत कोणताही प्रश्न असल्यास आम्हाला नक्की कळवा.",
    categoriesTitle: "तुम्ही कशासाठी संपर्क साधू शकता?",
    categories: [
      {
        title: "सामान्य चौकशी",
        body: "CropDoctor AI व्यासपीठ आणि उपलब्ध वैशिष्ट्यांबद्दल माहितीसाठी.",
      },
      {
        title: "तांत्रिक मदत",
        body: "अँड्रॉइड अ‍ॅप वापरताना किंवा खाते व्यवस्थापनाबाबत मदतीसाठी.",
      },
      {
        title: "अभिप्राय व सूचना",
        body: "शेतकरी अनुभव, भाषांतर किंवा अहवाल सुविधांवर तुमच्या सूचनांसाठी.",
      },
      {
        title: "सहकार्य व संशोधन",
        body: "कृषी ज्ञान, शैक्षणिक साहित्य किंवा संस्थात्मक सहकार्यासाठी.",
      },
    ],
    faqTitle: "नेहमी विचारले जाणारे प्रश्न",
    faqs: [
      {
        q: "माझा संपर्क संदेश कसा पाठवला जातो?",
        a: "तुमचा संदेश सुरक्षित सर्व्हरद्वारे थेट CropDoctor AI टीमच्या ईमेलवर पाठवला जातो.",
      },
      {
        q: "तातडीच्या पीक उपचारांसाठी हा फॉर्म वापरावा का?",
        a: "गंभीर पीक समस्या किंवा रासायनिक फवारणीच्या निर्णयासाठी कृपया तुमच्या स्थानिक कृषी विज्ञान केंद्राशी किंवा कृषी तज्ज्ञांशी संपर्क साधा.",
      },
      {
        q: "CropDoctor AI कोणत्या भाषांमध्ये उपलब्ध आहे?",
        a: "संपूर्ण वेबसाइट आणि अँड्रॉइड अ‍ॅप मराठी, हिंदी आणि इंग्रजीमध्ये उपलब्ध आहे.",
      },
    ],
    ctaTitle: "CropDoctor AI एक्सप्लोर करा",
    ctaBody: "अ‍ॅप डाउनलोड करा, व्यासपीठाची वैशिष्ट्ये पहा किंवा पीक रोग ग्रंथालय वाचा.",
  },
  hi: {
    eyebrow: "संपर्क और सहयोग",
    heroTitle: "आइए मिलकर खेती को और सक्षम बनाएं",
    heroSubtitle:
      "CropDoctor AI प्लेटफ़ॉर्म, एंड्रॉइड ऐप, रोग ज्ञान पुस्तकालय या सहयोग से जुड़े किसी भी प्रश्न के लिए हमसे संपर्क करें।",
    categoriesTitle: "आप किन विषयों पर संपर्क कर सकते हैं?",
    categories: [
      {
        title: "सामान्य पूछताछ",
        body: "CropDoctor AI प्लेटफ़ॉर्म और इसकी सुविधाओं की जानकारी के लिए।",
      },
      {
        title: "तकनीकी सहायता",
        body: "एंड्रॉइड ऐप उपयोग या खाते से जुड़ी तकनीकी सहायता के लिए।",
      },
      {
        title: "फीडबैक और सुझाव",
        body: "किसान अनुभव, अनुवाद या रिपोर्ट सुधार से जुड़े सुझावों के लिए।",
      },
      {
        title: "सहयोग और अनुसंधान",
        body: "कृषि ज्ञान, शैक्षिक सामग्री या संस्थागत सहयोग के लिए।",
      },
    ],
    faqTitle: "अक्सर पूछे जाने वाले प्रश्न",
    faqs: [
      {
        q: "मेरा संपर्क संदेश कैसे भेजा जाता है?",
        a: "आपका संदेश सुरक्षित सर्वर के माध्यम से सीधे CropDoctor AI टीम के ईमेल पर भेजा जाता है।",
      },
      {
        q: "क्या आपातकालीन फसल उपचार के लिए इस फ़ॉर्म का उपयोग करें?",
        a: "गंभीर फसल रोग या रासायनिक छिड़काव के निर्णय के लिए कृपया अपने नजदीकी कृषि विज्ञान केंद्र या कृषि विशेषज्ञ से परामर्श लें।",
      },
      {
        q: "CropDoctor AI किन भाषाओं में उपलब्ध है?",
        a: "वेबसाइट और एंड्रॉइड ऐप मराठी, हिंदी और अंग्रेज़ी भाषाओं में उपलब्ध हैं।",
      },
    ],
    ctaTitle: "CropDoctor AI को एक्सप्लोर करें",
    ctaBody: "ऐप डाउनलोड करें, प्लेटफ़ॉर्म की विशेषताएं देखें या फसल रोग पुस्तकालय पढ़ें।",
  },
  en: {
    eyebrow: "Contact & Support",
    heroTitle: "Let's Grow Together",
    heroSubtitle:
      "Reach out to the CropDoctor AI team for platform questions, Android app support, content feedback, or collaboration enquiries.",
    categoriesTitle: "How Can We Help?",
    categories: [
      {
        title: "General Enquiries",
        body: "Questions about the CropDoctor AI platform, supported crops, and features.",
      },
      {
        title: "Technical Support",
        body: "Assistance with using the Android app, account access, or scan reports.",
      },
      {
        title: "Platform Feedback",
        body: "Suggestions to improve farmer usability, Marathi/Hindi clarity, or educational content.",
      },
      {
        title: "Collaboration Enquiries",
        body: "Discussions around agricultural knowledge, research, or educational outreach.",
      },
    ],
    faqTitle: "Frequently Asked Questions",
    faqs: [
      {
        q: "How is my message delivered?",
        a: "Your submission is validated and delivered securely through our backend mail service to the CropDoctor AI team.",
      },
      {
        q: "Should I use this form for urgent field treatment advice?",
        a: "For urgent crop outbreaks or chemical spray decisions, please consult your local agricultural extension officer or agronomist.",
      },
      {
        q: "Which languages does CropDoctor AI support?",
        a: "Both the public website and the Android application support Marathi, Hindi, and English.",
      },
    ],
    ctaTitle: "Explore CropDoctor AI",
    ctaBody: "Download the Android app, explore platform capabilities, or browse the Disease Library.",
  },
} as const;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string }>;
}): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  const t = DICTIONARIES[lang].contact;
  return {
    title: `${t.title} — CropDoctor AI`,
    description: t.subtitle,
    alternates: {
      canonical: `${SITE_URL}/${lang}/contact`,
      languages: {
        mr: `${SITE_URL}/mr/contact`,
        hi: `${SITE_URL}/hi/contact`,
        en: `${SITE_URL}/en/contact`,
      },
    },
  };
}

export default async function ContactPage({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const dict = DICTIONARIES[lang];
  const c = CONTACT_COPY[lang];

  return (
    <>
      {/* A. CONTACT HERO */}
      <section className="hero-premium hero-compact">
        <div className="container split-grid">
          <div>
            <span className="eyebrow">
              <span className="eyebrow-dot" aria-hidden="true" />
              {c.eyebrow}
            </span>
            <h1 className="hero-title" style={{ marginBottom: 12 }}>
              {c.heroTitle}
            </h1>
            <p className="hero-subtitle" style={{ marginBottom: 0 }}>
              {c.heroSubtitle}
            </p>
          </div>
          <div className="visual-frame" style={{ maxHeight: 280 }}>
            <img
              src="/images/scanner-leaf-3d.webp"
              alt={c.heroTitle}
              width={900}
              height={900}
              style={{ objectFit: "cover", height: "100%", width: "100%" }}
            />
          </div>
        </div>
      </section>

      {/* B & C. ENQUIRY CATEGORIES + PREMIUM CONTACT FORM */}
      <section className="section">
        <div className="container contact-main-grid">
          <div style={{ display: "grid", gap: 14, alignContent: "start" }}>
            <h2 style={{ margin: "0 0 4px", fontSize: "1.4rem" }}>{c.categoriesTitle}</h2>
            {c.categories.map((cat, idx) => (
              <div className="card" key={cat.title} style={{ padding: 18 }}>
                <div style={{ display: "flex", gap: 12, alignItems: "flex-start" }}>
                  <span className="pill" style={{ flexShrink: 0 }}>0{idx + 1}</span>
                  <div>
                    <h3 style={{ margin: "0 0 4px", fontSize: "1.02rem" }}>{cat.title}</h3>
                    <p className="muted" style={{ margin: 0, fontSize: "0.92rem" }}>{cat.body}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <ContactForm locale={lang} />
        </div>
      </section>

      {/* E. CONTACT FAQ */}
      <section className="section section-surface">
        <div className="container">
          <h2 className="section-title" style={{ marginBottom: 24 }}>{c.faqTitle}</h2>
          <div className="grid">
            {c.faqs.map((faq) => (
              <div className="card" key={faq.q}>
                <h3 style={{ marginTop: 0, fontSize: "1.05rem" }}>{faq.q}</h3>
                <p className="muted" style={{ marginBottom: 0 }}>{faq.a}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* F. FINAL CTA */}
      <section className="section">
        <div className="container">
          <div className="card" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 20 }}>
            <div>
              <h2 style={{ margin: "0 0 6px", fontSize: "1.45rem" }}>{c.ctaTitle}</h2>
              <p className="muted" style={{ margin: 0 }}>{c.ctaBody}</p>
            </div>
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
              <Link className="btn" href={`/${lang}/download`}>{dict.nav.download}</Link>
              <Link className="btn-outline" href={`/${lang}/features`}>{dict.sections.featuresTitle}</Link>
              <Link className="btn-outline" href={`/${lang}/diseases`}>{dict.nav.diseases}</Link>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
