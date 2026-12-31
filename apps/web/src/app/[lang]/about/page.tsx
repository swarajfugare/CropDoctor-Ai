import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { DICTIONARIES, isLocale, Locale, SITE_URL } from "@/lib/i18n";

const ABOUT_COPY: Record<
  Locale,
  {
    kicker: string;
    heroTitle: string;
    heroSubtitle: string;
    visionTitle: string;
    visionBody: string;
    questionsTitle: string;
    questions: string[];
    honestyTitle: string;
    honestyPoints: string[];
    roadmapTitle: string;
    mvpTitle: string;
    mvpItems: string[];
    plannedTitle: string;
    plannedItems: string[];
    archTitle: string;
    archLayers: Array<{ layer: string; stack: string; detail: string }>;
    devKicker: string;
    devTitle: string;
    devRole: string;
    devCollege: string;
    devBio: string;
    devContributions: string[];
    ctaDownload: string;
    ctaContact: string;
  }
> = {
  mr: {
    kicker: "प्रकल्प दृष्टीकोन आणि तंत्रज्ञान",
    heroTitle: "डिजिटल शेती आरोग्य नोंद आणि प्रामाणिक AI मदत",
    heroSubtitle:
      "CropDoctor AI हे फक्त एक फोटो स्कॅनर नाही — ते प्रत्येक शेतकऱ्याच्या शेतासाठी, प्लॉटसाठी आणि पिकासाठी संपूर्ण डिजिटल आरोग्य नोंद तयार करते.",
    visionTitle: "डिजिटल फार्म हेल्थ रेकॉर्ड (Digital Farm Health Record)",
    visionBody:
      "अनेक अ‍ॅप्स फक्त एकदाच फोटो स्कॅन करून सोडून देतात. CropDoctor AI शेत, प्लॉट, पीक टप्पे, AI तपासणी अहवाल, फॉलो-अप नोंदी, शेत डायरी आणि खर्च एकाच टाइमलाइनमध्ये जोडते.",
    questionsTitle: "शेतकऱ्यांच्या ४ महत्त्वाच्या प्रश्नांची उत्तरे",
    questions: [
      "१. पिकावर कोणता संभाव्य रोग किंवा समस्या असू शकते?",
      "२. शेतात पुढे काय तपासावे आणि कोणती काळजी घ्यावी?",
      "३. कोणती सुरक्षित व योग्य कृती करावी?",
      "४. वेळेनुसार पिकाच्या आरोग्यात सुधारणा होत आहे का?",
    ],
    honestyTitle: "AI मर्यादा आणि पारदर्शकता",
    honestyPoints: [
      "AI कॉन्फिडन्स स्कोअर म्हणजे रोगाची १००% खात्री नाही; कमी खात्री असल्यास अ‍ॅप स्पष्टपणे सांगते.",
      "अपुऱ्या प्रकाशात किंवा अस्पष्ट फोटोवर चुकीचा दावा करण्याऐवजी पुन्हा फोटो घेण्याचा व कृषी तज्ज्ञांचा सल्ला घेण्याचा पर्याय दिला जातो.",
      "कोणत्याही रासायनिक कीटकनाशकाचे अप्रमाणित डोस अ‍ॅप स्वतःहून सुचवत नाही.",
    ],
    roadmapTitle: "विकास टप्पे: पूर्ण झालेले vs आगामी",
    mvpTitle: "सध्या उपलब्ध (Phase 1 MVP)",
    mvpItems: [
      "मराठी, हिंदी व इंग्रजीमध्ये Android अ‍ॅप आणि अधिकृत वेबसाइट",
      "शेत, प्लॉट, पीक टप्पे, डायरी, खर्च व फॉलो-अप व्यवस्थापन",
      "कॅमेरा/गॅलरी AI पान तपासणी आणि अहवाल शेअरिंग",
      "रूम (Room) ऑफलाइन कॅश आणि बॅकग्राउंड सिंक",
      "Super Admin पॅनेल, रोग ज्ञान संग्रह, ब्लॉग व पुश नोटिफिकेशन्स",
    ],
    plannedTitle: "आगामी टप्पे (Phase 2 & 3)",
    plannedItems: [
      "स्थानिक कृषी शास्त्रज्ञांचे थेट पुनरावलोकन कार्यप्रवाह",
      "हवामान-आधारित रोग जोखीम सूचना अधिक अचूक करणे",
      "विस्तारित प्रादेशिक पीक मॉडेल्स आणि फील्ड व्हॅलिडेशन",
    ],
    archTitle: "तांत्रिक रचना (System Architecture)",
    archLayers: [
      {
        layer: "शेतकरी Android अ‍ॅप",
        stack: "Kotlin · Jetpack Compose · CameraX · Room · WorkManager",
        detail: "ऑफलाइन-फर्स्ट डेटा साठवणूक, कॅमेरा स्कॅन व FCM पुश नोटिफिकेशन्स.",
      },
      {
        layer: "वेबसाइट आणि Admin पॅनेल",
        stack: "Next.js 15 · TypeScript",
        detail: "बहुभाषिक सार्वजनिक वेबसाइट आणि Super Admin डॅशबोर्ड.",
      },
      {
        layer: "API आणि AI सर्व्हिसेस",
        stack: "Fastify 5 (Node.js) · Python/FastAPI · Gemini AI",
        detail: "प्रमाणित REST API, दर नियंत्रण, आणि सुरक्षित सर्व्हर-साइड AI विश्लेषण.",
      },
      {
        layer: "डेटाबेस आणि स्टोरेज",
        stack: "Supabase PostgreSQL · Row Level Security · Auth · Storage",
        detail: "शेतकऱ्यांच्या डेटाचे संरक्षण आणि सुरक्षित मीडिया साठवणूक.",
      },
    ],
    devKicker: "डेव्हलपर परिचय",
    devTitle: "Sanskar Suryawanshi",
    devRole: "Developer of CropDoctor AI",
    devCollege: "Bharti Vidyapeeth College of Engineering",
    devBio:
      "शेतकऱ्यांसाठी सोपे, ऑफलाइन-सक्षम आणि प्रामाणिक AI पीक आरोग्य व्यासपीठ उभारण्यासाठी Android अ‍ॅप, सर्व्हर API, वेबसाइट आणि Admin पॅनेलची संपूर्ण रचना व विकास केला.",
    devContributions: [
      "Kotlin + Jetpack Compose Android अ‍ॅप आणि ऑफलाइन Room सिंक",
      "Fastify Node.js API, Supabase RLS सुरक्षा आणि Gemini AI इंटिग्रेशन",
      "Next.js बहुभाषिक सार्वजनिक वेबसाइट आणि Super Admin नियंत्रण केंद्र",
    ],
    ctaDownload: "Android अ‍ॅप डाउनलोड करा",
    ctaContact: "संपर्क साधा",
  },
  hi: {
    kicker: "परियोजना दृष्टिकोण और तकनीक",
    heroTitle: "डिजिटल खेत स्वास्थ्य रिकॉर्ड और ईमानदार AI सहायता",
    heroSubtitle:
      "CropDoctor AI केवल एक फोटो स्कैनर नहीं है — यह हर किसान के खेत, प्लॉट और फसल के लिए एक संपूर्ण डिजिटल स्वास्थ्य रिकॉर्ड तैयार करता है।",
    visionTitle: "डिजिटल फार्म हेल्थ रिकॉर्ड (Digital Farm Health Record)",
    visionBody:
      "अधिकांश ऐप केवल एक बार पत्ती की फोटो स्कैन करके छोड़ देते हैं। CropDoctor AI खेत, प्लॉट, फसल चरण, AI जांच रिपोर्ट, फॉलो-अप, डायरी और खर्च को एक समयरेखा में जोड़ता है।",
    questionsTitle: "किसानों के 4 मुख्य प्रश्नों के उत्तर",
    questions: [
      "1. फसल में कौन सी संभावित समस्या या रोग हो सकता है?",
      "2. खेत में आगे क्या जांच करनी चाहिए?",
      "3. कौन सा सुरक्षित और उपयुक्त कदम उठाना चाहिए?",
      "4. क्या समय के साथ फसल के स्वास्थ्य में सुधार हो रहा है?",
    ],
    honestyTitle: "AI की सीमाएँ और पारदर्शिता",
    honestyPoints: [
      "AI कॉन्फिडेंस स्कोर रोग की 100% गारंटी नहीं है; कम विश्वास होने पर ऐप स्पष्ट रूप से बताता है।",
      "कम रोशनी या धुंधली तस्वीर पर गलत दावा करने के बजाय पुनः फोटो लेने और विशेषज्ञ सलाह का सुझाव दिया जाता है।",
      "ऐप बिना सत्यापन के रासायनिक कीटनाशक की मात्रा अपने आप नहीं बताता।",
    ],
    roadmapTitle: "विकास चरण: वर्तमान बनाम आगामी",
    mvpTitle: "वर्तमान में उपलब्ध (Phase 1 MVP)",
    mvpItems: [
      "मराठी, हिंदी और अंग्रेज़ी में Android ऐप और आधिकारिक वेबसाइट",
      "खेत, प्लॉट, फसल चरण, डायरी, खर्च और फॉलो-अप प्रबंधन",
      "कैमरा/गैलरी AI पत्ती जांच और रिपोर्ट शेयरिंग",
      "Room ऑफलाइन कैश और बैकग्राउंड सिंक",
      "Super Admin पैनल, रोग ज्ञान पुस्तकालय, ब्लॉग और पुश नोटिफिकेशन",
    ],
    plannedTitle: "आगामी चरण (Phase 2 & 3)",
    plannedItems: [
      "स्थानीय कृषि विशेषज्ञों के लिए प्रत्यक्ष समीक्षा वर्कफ़्लो",
      "मौसम-आधारित रोग जोखिम अलर्ट का विस्तार",
      "अधिक क्षेत्रीय फसल मॉडल और फील्ड सत्यापन",
    ],
    archTitle: "तकनीकी संरचना (System Architecture)",
    archLayers: [
      {
        layer: "किसान Android ऐप",
        stack: "Kotlin · Jetpack Compose · CameraX · Room · WorkManager",
        detail: "ऑफलाइन-फर्स्ट स्टोरेज, कैमरा स्कैन और FCM पुश नोटिफिकेशन।",
      },
      {
        layer: "वेबसाइट और Admin पैनल",
        stack: "Next.js 15 · TypeScript",
        detail: "बहुभाषी सार्वजनिक वेबसाइट और Super Admin डैशबोर्ड।",
      },
      {
        layer: "API और AI सेवाएँ",
        stack: "Fastify 5 (Node.js) · Python/FastAPI · Gemini AI",
        detail: "सुरक्षित REST API, रेट लिमिटिंग और सर्वर-साइड AI विश्लेषण।",
      },
      {
        layer: "डेटाबेस और स्टोरेज",
        stack: "Supabase PostgreSQL · Row Level Security · Auth · Storage",
        detail: "किसानों के डेटा की सुरक्षा और मीडिया भंडारण।",
      },
    ],
    devKicker: "डेवलपर प्रोफ़ाइल",
    devTitle: "Sanskar Suryawanshi",
    devRole: "Developer of CropDoctor AI",
    devCollege: "Bharti Vidyapeeth College of Engineering",
    devBio:
      "किसानों के लिए सरल, ऑफलाइन-सक्षम और भरोसेमंद AI फसल स्वास्थ्य मंच बनाने हेतु Android ऐप, बैकएंड API, वेबसाइट और Admin पैनल का पूर्ण विकास किया।",
    devContributions: [
      "Kotlin + Jetpack Compose Android ऐप और ऑफलाइन Room सिंक",
      "Fastify Node.js API, Supabase RLS सुरक्षा और Gemini AI एकीकरण",
      "Next.js बहुभाषी वेबसाइट और Super Admin कमांड सेंटर",
    ],
    ctaDownload: "Android ऐप डाउनलोड करें",
    ctaContact: "संपर्क करें",
  },
  en: {
    kicker: "Project Vision & Engineering",
    heroTitle: "Digital Farm Health Record & Honest Crop AI",
    heroSubtitle:
      "CropDoctor AI goes beyond one-off leaf scans to maintain a structured digital health timeline for every farm, plot, and crop.",
    visionTitle: "The Digital Farm Health Record",
    visionBody:
      "Most leaf-scanner apps stop at a single prediction. CropDoctor AI connects farms, plots, crop lifecycle stages, AI scan reports, follow-up observations, farm diary entries, and expenses into one coherent record.",
    questionsTitle: "Built Around 4 Core Farmer Questions",
    questions: [
      "1. What might be wrong with this crop?",
      "2. What should I check next in the field?",
      "3. What action is appropriate and safe?",
      "4. Is the crop improving over time?",
    ],
    honestyTitle: "AI Boundaries & Scientific Honesty",
    honestyPoints: [
      "Model confidence scores are not calibrated disease probabilities; low-confidence results explicitly surface uncertainty.",
      "Blurry or poorly lit photos trigger honest abstention and guidance to retake or consult an agronomist.",
      "The system never fabricates unverified chemical pesticide dosages.",
    ],
    roadmapTitle: "Implementation Status: MVP vs Planned",
    mvpTitle: "Implemented Today (Phase 1 MVP)",
    mvpItems: [
      "Multilingual Android App & Public Website (Marathi, Hindi, English)",
      "Farm, Plot, Crop lifecycle, Diary, Expense & Follow-up management",
      "CameraX / Gallery Gemini AI leaf scanning & shareable diagnosis cards",
      "Offline-first Room database with WorkManager background sync",
      "Super Admin Command Center, Disease Library, Blogs & FCM Push Alerts",
    ],
    plannedTitle: "Planned Next (Phase 2 & 3)",
    plannedItems: [
      "Direct regional agronomist review & escalation workflows",
      "Hyper-local weather-linked disease risk alerts",
      "Expanded regional crop models & formal field validation",
    ],
    archTitle: "System Architecture",
    archLayers: [
      {
        layer: "Farmer Android App",
        stack: "Kotlin · Jetpack Compose · CameraX · Room · WorkManager",
        detail: "Offline-first farm records, leaf capture, and FCM push notifications.",
      },
      {
        layer: "Web & Admin Portals",
        stack: "Next.js 15 · TypeScript",
        detail: "Multilingual public platform and Super Admin analytics/moderation panel.",
      },
      {
        layer: "Backend & AI Services",
        stack: "Fastify 5 (Node.js) · Python/FastAPI · Gemini AI",
        detail: "Authenticated REST API, rate limiting, and server-side AI inference.",
      },
      {
        layer: "Database & Storage",
        stack: "Supabase PostgreSQL · Row Level Security · Auth · Storage",
        detail: "Per-farmer data isolation and secure leaf image persistence.",
      },
    ],
    devKicker: "Developer Profile",
    devTitle: "Sanskar Suryawanshi",
    devRole: "Developer of CropDoctor AI",
    devCollege: "Bharti Vidyapeeth College of Engineering",
    devBio:
      "Designed and engineered the end-to-end CropDoctor AI ecosystem—spanning the offline-first Android application, Fastify backend, Next.js public portal, Super Admin dashboard, and Gemini AI pipeline.",
    devContributions: [
      "Android client in Kotlin & Jetpack Compose with Room + WorkManager sync",
      "Fastify 5 Node.js API, Supabase PostgreSQL RLS & Gemini AI integration",
      "Multilingual Next.js public website & Super Admin analytics command center",
    ],
    ctaDownload: "Download Android App",
    ctaContact: "Contact Us",
  },
};

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string }>;
}): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  const t = DICTIONARIES[lang];
  return {
    title: `${t.about.title} — CropDoctor AI`,
    description: t.about.intro,
    alternates: {
      canonical: `${SITE_URL}/${lang}/about`,
      languages: {
        mr: `${SITE_URL}/mr/about`,
        hi: `${SITE_URL}/hi/about`,
        en: `${SITE_URL}/en/about`,
      },
    },
  };
}

export default async function AboutPage({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const t = DICTIONARIES[lang];
  const c = ABOUT_COPY[lang];

  return (
    <section className="section">
      <div className="container" style={{ display: "grid", gap: 36 }}>
        {/* HERO INTRO */}
        <div className="split-grid">
          <div>
            <span className="section-kicker">{c.kicker}</span>
            <h1 style={{ fontSize: "clamp(1.85rem, 3.6vw, 2.7rem)", margin: "0 0 14px" }}>
              {c.heroTitle}
            </h1>
            <p className="muted" style={{ fontSize: "1.06rem", marginBottom: 20 }}>
              {c.heroSubtitle}
            </p>
            <div className="cta-row">
              <Link className="btn" href={`/${lang}/download`}>
                {c.ctaDownload}
              </Link>
              <Link className="btn-outline" href={`/${lang}/contact`}>
                {c.ctaContact}
              </Link>
            </div>
          </div>

          <div className="visual-frame">
            <img
              src="/images/hero-plant-3d.webp"
              alt="CropDoctor AI Digital Farm Health Record"
              width={1024}
              height={1024}
            />
          </div>
        </div>

        {/* VISION + 4 FARMER QUESTIONS + AI HONESTY */}
        <div className="grid">
          <div className="card">
            <h2 style={{ marginTop: 0 }}>{c.visionTitle}</h2>
            <p className="muted" style={{ marginBottom: 0 }}>{c.visionBody}</p>
          </div>
          <div className="card">
            <h2 style={{ marginTop: 0 }}>{c.questionsTitle}</h2>
            <ul style={{ margin: 0, paddingLeft: 18, display: "grid", gap: 8 }}>
              {c.questions.map((q) => (
                <li key={q} style={{ fontWeight: 600 }}>{q}</li>
              ))}
            </ul>
          </div>
          <div className="card">
            <h2 style={{ marginTop: 0 }}>{c.honestyTitle}</h2>
            <ul style={{ margin: 0, paddingLeft: 18, display: "grid", gap: 8 }}>
              {c.honestyPoints.map((pt) => (
                <li key={pt} className="muted">{pt}</li>
              ))}
            </ul>
          </div>
        </div>

        {/* ARCHITECTURE STACK */}
        <div>
          <h2 className="section-title" style={{ marginBottom: 16 }}>{c.archTitle}</h2>
          <div className="grid">
            {c.archLayers.map((item) => (
              <div className="card" key={item.layer}>
                <span className="pill" style={{ marginBottom: 8 }}>{item.layer}</span>
                <div style={{ fontWeight: 700, fontSize: "0.95rem", marginBottom: 6 }}>{item.stack}</div>
                <p className="muted" style={{ margin: 0, fontSize: "0.9rem" }}>{item.detail}</p>
              </div>
            ))}
          </div>
        </div>

        {/* ROADMAP: IMPLEMENTED VS PLANNED */}
        <div className="split-grid">
          <div className="card" style={{ borderTop: "4px solid var(--primary)" }}>
            <h2 style={{ marginTop: 0 }}>{c.mvpTitle}</h2>
            <ul style={{ margin: 0, paddingLeft: 18, display: "grid", gap: 8 }}>
              {c.mvpItems.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
          <div className="card" style={{ borderTop: "4px solid var(--accent)" }}>
            <h2 style={{ marginTop: 0 }}>{c.plannedTitle}</h2>
            <ul style={{ margin: 0, paddingLeft: 18, display: "grid", gap: 8 }}>
              {c.plannedItems.map((item) => (
                <li key={item} className="muted">{item}</li>
              ))}
            </ul>
          </div>
        </div>

        {/* DEVELOPER PROFILE */}
        <div
          className="card"
          style={{
            display: "flex",
            gap: 24,
            alignItems: "center",
            flexWrap: "wrap",
            borderLeft: "5px solid var(--primary)",
          }}
        >
          <div
            aria-hidden="true"
            style={{
              width: 84,
              height: 84,
              borderRadius: "50%",
              background: "linear-gradient(135deg, #14532d 0%, #16a34a 100%)",
              color: "#ffffff",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: "1.75rem",
              fontWeight: 800,
              letterSpacing: "0.04em",
              flexShrink: 0,
            }}
          >
            SS
          </div>
          <div style={{ flex: "1 1 320px", display: "grid", gap: 8 }}>
            <div>
              <span className="section-kicker">{c.devKicker}</span>
              <h2 style={{ margin: "2px 0 4px" }}>{c.devTitle}</h2>
              <div style={{ fontWeight: 700, color: "var(--primary)" }}>{c.devRole}</div>
              <div className="muted" style={{ fontSize: "0.92rem" }}>{c.devCollege}</div>
            </div>
            <p className="muted" style={{ margin: "4px 0" }}>{c.devBio}</p>
            <ul style={{ margin: 0, paddingLeft: 18, display: "grid", gap: 4, fontSize: "0.9rem" }}>
              {c.devContributions.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
        </div>

        {/* CORE PRINCIPLES */}
        <div className="grid">
          {t.about.principles.map((p) => (
            <div className="card" key={p}>
              <p style={{ margin: 0, fontWeight: 600 }}>{p}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
