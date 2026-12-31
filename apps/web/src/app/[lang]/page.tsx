import Link from "next/link";
import { notFound } from "next/navigation";
import { MotionReveal } from "@/components/MotionReveal";
import { DICTIONARIES, isLocale } from "@/lib/i18n";
import {
  fetchPublicAdvisories,
  fetchPublicAnnouncements,
  fetchPublicBlogs,
  fetchPublicDiseases,
} from "@/lib/publicApi";

const COPY = {
  mr: {
    heroTitleTop: "निरोगी पिके.",
    heroTitleAccent: "योग्य निर्णय.",
    explorePlatform: "व्यासपीठ पहा",
    valueKicker: "शेतकऱ्यांसाठी विश्वासार्ह मदत",
    valueTitle: "शेतातील प्रत्येक निर्णयासाठी स्पष्ट माहिती",
    values: [
      {
        title: "प्रामाणिक AI तपासणी",
        body: "पानांच्या फोटोवर आधारित प्राथमिक तपासणी; खात्री नसल्यास तज्ज्ञांचा सल्ला सुचवला जातो.",
      },
      {
        title: "संपूर्ण डिजिटल शेती नोंद",
        body: "शेत, प्लॉट, पीक टप्पे, तपासणी इतिहास आणि खर्च एकाच ठिकाणी सुरक्षित राहतात.",
      },
      {
        title: "तुमच्या भाषेत मार्गदर्शन",
        body: "मराठी, हिंदी आणि इंग्रजीमध्ये सोप्या भाषेत अहवाल, लक्षणे आणि प्रतिबंधात्मक उपाय.",
      },
    ],
    showcaseKicker: "अँड्रॉइड अ‍ॅप अनुभव",
    showcaseTitle: "शेतकऱ्यांच्या सोयीसाठी डिझाइन केलेले अ‍ॅप",
    showcaseBody:
      "डॅशबोर्ड, AI पीक स्कॅनर, सोपा निदान अहवाल, उपचार मार्गदर्शन आणि शेत नोंदी — सर्व काही एका स्वच्छ इंटरफेसमध्ये.",
    showcaseItems: [
      "डॅशबोर्ड आणि पिकांचा आढावा",
      "कॅमेरा व गॅलरीद्वारे पान तपासणी",
      "सोपा मराठी/हिंदी निदान अहवाल",
      "शेत, प्लॉट आणि खर्च व्यवस्थापन",
    ],
    libraryKicker: "रोग ज्ञान संग्रह",
    librarySubtitle: "सत्यापित पीक रोग लक्षणे, प्रतिबंध आणि सुरक्षित काळजीची माहिती.",
    advisoryKicker: "कृषी सल्ला",
    advisoryTitle: "मंजूर कृषी सल्ले आणि काळजी मार्गदर्शन",
    advisoryNote:
      "सामान्य शैक्षणिक माहिती आणि तज्ज्ञांनी तपासलेले सल्ले स्पष्टपणे वेगळे दाखवले आहेत.",
    langKicker: "बहुभाषिक सुविधा",
    langTitle: "मराठी, हिंदी आणि इंग्रजीमध्ये उपलब्ध",
    langBody:
      "तुमच्या आवडीच्या भाषेत वेबसाइट आणि अँड्रॉइड अ‍ॅप वापरा. प्रत्येक पानावर सहज भाषा बदलता येते.",
  },
  hi: {
    heroTitleTop: "स्वस्थ फसलें.",
    heroTitleAccent: "समझदार निर्णय.",
    explorePlatform: "प्लेटफ़ॉर्म देखें",
    valueKicker: "किसानों के लिए विश्वसनीय सहायता",
    valueTitle: "खेत के हर निर्णय के लिए स्पष्ट जानकारी",
    values: [
      {
        title: "ईमानदार AI जांच",
        body: "पत्ती की तस्वीर के आधार पर प्रारंभिक जांच; अनिश्चितता होने पर विशेषज्ञ सलाह का सुझाव।",
      },
      {
        title: "डिजिटल खेत और फसल रिकॉर्ड",
        body: "खेत, प्लॉट, फसल चरण, स्कैन इतिहास और खर्च एक सुरक्षित स्थान पर।",
      },
      {
        title: "आपकी भाषा में मार्गदर्शन",
        body: "मराठी, हिंदी और अंग्रेज़ी में सरल रिपोर्ट, लक्षण और रोकथाम के उपाय।",
      },
    ],
    showcaseKicker: "एंड्रॉइड ऐप अनुभव",
    showcaseTitle: "किसानों की सुविधा के लिए डिज़ाइन किया गया ऐप",
    showcaseBody:
      "डैशबोर्ड, AI फसल स्कैनर, सरल जांच रिपोर्ट, उपचार मार्गदर्शन और खेत रिकॉर्ड — सब कुछ एक साफ इंटरफ़ेस में।",
    showcaseItems: [
      "डैशबोर्ड और फसल स्वास्थ्य सारांश",
      "कैमरा और गैलरी से पत्ती स्कैन",
      "सरल हिंदी/मराठी जांच रिपोर्ट",
      "खेत, प्लॉट और खर्च प्रबंधन",
    ],
    libraryKicker: "रोग ज्ञान पुस्तकालय",
    librarySubtitle: "सत्यापित फसल रोग लक्षण, रोकथाम और सुरक्षित देखभाल की जानकारी।",
    advisoryKicker: "कृषि सलाह",
    advisoryTitle: "स्वीकृत कृषि सलाह और देखभाल मार्गदर्शन",
    advisoryNote:
      "सामान्य शैक्षिक जानकारी और समीक्षित सलाह को स्पष्ट रूप से अलग दिखाया जाता है।",
    langKicker: "बहुभाषी अनुभव",
    langTitle: "मराठी, हिंदी और अंग्रेज़ी में उपलब्ध",
    langBody:
      "अपनी पसंदीदा भाषा में वेबसाइट और एंड्रॉइड ऐप का उपयोग करें। हर पेज पर भाषा बदलना आसान है।",
  },
  en: {
    heroTitleTop: "Healthier Crops.",
    heroTitleAccent: "Smarter Decisions.",
    explorePlatform: "Explore the Platform",
    valueKicker: "Built for Real Farming",
    valueTitle: "Clear crop intelligence without unnecessary complexity",
    values: [
      {
        title: "Honest AI Screening",
        body: "Leaf photo screening with transparent confidence and clear guidance to consult experts when uncertain.",
      },
      {
        title: "Digital Farm Health Records",
        body: "Keep farms, plots, crop lifecycle stages, scan reports, and farm expenses organized in one place.",
      },
      {
        title: "Regional Language Clarity",
        body: "Available in Marathi, Hindi, and English with farmer-friendly summaries, symptoms, and safety notes.",
      },
    ],
    showcaseKicker: "Android App Experience",
    showcaseTitle: "Designed for clarity in the field",
    showcaseBody:
      "Dashboard overview, leaf scanning, farmer-friendly diagnosis reports, treatment guidance, and farm records in one unified Android app.",
    showcaseItems: [
      "Dashboard & crop overview",
      "Leaf scanning via camera or gallery",
      "Structured farmer-friendly scan reports",
      "Farm, plot, crop & expense tracking",
    ],
    libraryKicker: "Disease Knowledge Library",
    librarySubtitle: "Reviewed crop disease symptoms, prevention, and safe care guidance.",
    advisoryKicker: "Agricultural Advisories",
    advisoryTitle: "Reviewed agricultural advisories",
    advisoryNote:
      "General educational information and reviewed crop recommendations are clearly distinguished.",
    langKicker: "Multilingual Access",
    langTitle: "Built for Marathi, Hindi, and English",
    langBody:
      "Switch seamlessly between Marathi, Hindi, and English across the public website and Android application.",
  },
} as const;

export default async function HomePage({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const t = DICTIONARIES[lang];
  const c = COPY[lang];

  const [blogs, diseases, advisories, announcements] = await Promise.all([
    fetchPublicBlogs({ language: lang, limit: 3 }),
    fetchPublicDiseases({ language: lang, limit: 3 }),
    fetchPublicAdvisories(lang),
    fetchPublicAnnouncements(lang),
  ]);

  const firstFeature = t.features[0];
  const secondFeature = t.features[1];
  const otherFeatures = t.features.slice(2);

  return (
    <>
      {/* HERO */}
      <section className="hero-premium">
        <div className="container hero-grid">
          <div>
            <span className="eyebrow">
              <span className="eyebrow-dot" aria-hidden="true" />
              {t.hero.eyebrow}
            </span>
            <h1 className="hero-title">
              {c.heroTitleTop} <span className="hero-title-accent">{c.heroTitleAccent}</span>
            </h1>
            <p className="hero-subtitle">{t.hero.subtitle}</p>
            <div className="cta-row">
              <Link className="btn" href={`/${lang}/features`}>
                {c.explorePlatform}
              </Link>
              <Link className="btn-outline" href={`/${lang}/download`}>
                {t.hero.ctaDownload}
              </Link>
            </div>
            <div className="notice">
              <strong>{t.hero.disclaimerTitle}</strong> {t.hero.disclaimerBody}
            </div>
          </div>

          <div className="hero-visual-wrap hero-float">
            <img
              src="/images/hero-plant-3d.webp"
              alt="CropDoctor AI 3D healthy crop plant"
              className="hero-visual-img"
              width={1024}
              height={1024}
              fetchPriority="high"
            />
          </div>
        </div>
      </section>

      {/* TRUST & PRODUCT VALUE */}
      <section className="section">
        <div className="container">
          <MotionReveal>
            <div className="section-header">
              <span className="section-kicker">{c.valueKicker}</span>
              <h2 className="section-title">{c.valueTitle}</h2>
            </div>
          </MotionReveal>
          <div className="grid">
            {c.values.map((v, idx) => (
              <MotionReveal key={v.title} delayMs={idx * 70}>
                <div className="card card-interactive" style={{ height: "100%" }}>
                  <div className="step-num">{idx + 1}</div>
                  <h3 style={{ marginTop: 0 }}>{v.title}</h3>
                  <p className="muted" style={{ marginBottom: 0 }}>{v.body}</p>
                </div>
              </MotionReveal>
            ))}
          </div>
        </div>
      </section>

      {/* PLATFORM FEATURES — BENTO SHOWCASE */}
      <section className="section section-surface">
        <div className="container">
          <MotionReveal>
            <div className="section-header">
              <span className="section-kicker">CropDoctor AI</span>
              <h2 className="section-title">{t.sections.featuresTitle}</h2>
            </div>
          </MotionReveal>

          <div className="bento-grid">
            {firstFeature && (
              <div className="card card-interactive bento-span-7 split-grid" style={{ gap: 20 }}>
                <div>
                  <span className="pill" style={{ marginBottom: 10 }}>01</span>
                  <h3 style={{ marginTop: 0 }}>{firstFeature.title}</h3>
                  <p className="muted" style={{ marginBottom: 0 }}>{firstFeature.body}</p>
                </div>
                <div className="visual-frame">
                  <img
                    src="/images/scanner-leaf-3d.webp"
                    alt={firstFeature.title}
                    width={900}
                    height={900}
                    loading="lazy"
                  />
                </div>
              </div>
            )}

            {secondFeature && (
              <div className="card card-interactive bento-span-5" style={{ display: "grid", gap: 16 }}>
                <div className="visual-frame" style={{ maxHeight: 210 }}>
                  <img
                    src="/images/farm-records-3d.webp"
                    alt={secondFeature.title}
                    width={900}
                    height={900}
                    loading="lazy"
                    style={{ objectFit: "cover", height: "100%", width: "100%" }}
                  />
                </div>
                <div>
                  <span className="pill" style={{ marginBottom: 8 }}>02</span>
                  <h3 style={{ marginTop: 0 }}>{secondFeature.title}</h3>
                  <p className="muted" style={{ marginBottom: 0 }}>{secondFeature.body}</p>
                </div>
              </div>
            )}

            {otherFeatures.map((f, i) => (
              <div className="card card-interactive bento-span-6" key={f.title}>
                <span className="pill" style={{ marginBottom: 10 }}>0{i + 3}</span>
                <h3 style={{ marginTop: 0 }}>{f.title}</h3>
                <p className="muted" style={{ marginBottom: 0 }}>{f.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* HOW IT WORKS */}
      <section className="section">
        <div className="container">
          <MotionReveal>
            <div className="section-header">
              <h2 className="section-title">{t.sections.howItWorksTitle}</h2>
            </div>
          </MotionReveal>
          <div className="steps-grid">
            {t.steps.map((s, idx) => (
              <MotionReveal key={s.num} delayMs={idx * 70}>
                <div className="card" style={{ height: "100%" }}>
                  <div className="step-num">{s.num}</div>
                  <h3 style={{ marginTop: 0 }}>{s.title}</h3>
                  <p className="muted" style={{ marginBottom: 0 }}>{s.body}</p>
                </div>
              </MotionReveal>
            ))}
          </div>
        </div>
      </section>

      {/* PRODUCT SHOWCASE (REAL ANDROID SCREENSHOT) */}
      <section className="section section-surface">
        <div className="container split-grid">
          <MotionReveal>
            <div>
              <span className="section-kicker">{c.showcaseKicker}</span>
              <h2 className="section-title">{c.showcaseTitle}</h2>
              <p className="section-subtitle" style={{ marginBottom: 20 }}>
                {c.showcaseBody}
              </p>
              <ul style={{ margin: "0 0 24px", paddingLeft: 20, display: "grid", gap: 8 }}>
                {c.showcaseItems.map((item) => (
                  <li key={item} style={{ fontWeight: 600 }}>{item}</li>
                ))}
              </ul>
              <Link className="btn" href={`/${lang}/download`}>
                {t.hero.ctaDownload}
              </Link>
            </div>
          </MotionReveal>

          <MotionReveal delayMs={100}>
            <div className="phone-mockup-shell">
              <div className="phone-mockup-screen">
                <img
                  src="/screenshots/android-welcome.png"
                  alt="CropDoctor AI Android App"
                  width={540}
                  height={1200}
                  loading="lazy"
                />
              </div>
            </div>
          </MotionReveal>
        </div>
      </section>

      {/* DISEASE KNOWLEDGE LIBRARY + SUPPORTED CROPS */}
      <section className="section">
        <div className="container">
          <div className="split-grid" style={{ marginBottom: 28 }}>
            <div>
              <span className="section-kicker">{c.libraryKicker}</span>
              <h2 className="section-title">{t.diseases.title}</h2>
              <p className="section-subtitle" style={{ marginBottom: 18 }}>
                {c.librarySubtitle}
              </p>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 16 }}>
                {t.supportedCrops.map((crop) => (
                  <Link
                    key={crop}
                    className="pill"
                    style={{ textDecoration: "none" }}
                    href={`/${lang}/diseases?crop=${encodeURIComponent(crop)}`}
                  >
                    {crop}
                  </Link>
                ))}
              </div>
              <Link className="btn-outline" href={`/${lang}/diseases`}>
                {t.hero.ctaDiseases} →
              </Link>
            </div>
            <div className="visual-frame">
              <img
                src="/images/disease-botanical-3d.webp"
                alt={t.diseases.title}
                width={900}
                height={675}
                loading="lazy"
              />
            </div>
          </div>

          {diseases.items.length > 0 && (
            <div className="grid">
              {diseases.items.map((d) => (
                <article className="card card-interactive" key={d.id}>
                  <span className="pill" style={{ marginBottom: 10 }}>{d.crop_name}</span>
                  <h3 style={{ marginTop: 0 }}>
                    <Link className="link-primary" href={`/${lang}/diseases/${d.id}`}>
                      {d.disease_name}
                    </Link>
                  </h3>
                  <p className="muted" style={{ marginBottom: 0 }}>
                    {d.symptoms.slice(0, 130)}…
                  </p>
                </article>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* ADVISORIES + MULTILINGUAL */}
      <section className="section section-surface">
        <div className="container split-grid">
          <div className="visual-frame">
            <img
              src="/images/advisory-landscape-3d.webp"
              alt={c.advisoryTitle}
              width={1200}
              height={675}
              loading="lazy"
            />
          </div>
          <div>
            <span className="section-kicker">{c.advisoryKicker}</span>
            <h2 className="section-title">{c.advisoryTitle}</h2>
            <p className="section-subtitle" style={{ marginBottom: 16 }}>
              {c.advisoryNote}
            </p>
            {announcements.items.length > 0 && (
              <div style={{ marginBottom: 14, display: "grid", gap: 10 }}>
                {announcements.items.slice(0, 2).map((ann) => (
                  <div className="card" key={ann.id} style={{ padding: 14, borderLeft: "4px solid var(--primary)" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap", marginBottom: 4 }}>
                      <span className="pill">{ann.category || "Update"}</span>
                      {ann.priority === "urgent" || ann.priority === "high" ? (
                        <span className="pill">{ann.priority}</span>
                      ) : null}
                    </div>
                    <h3 style={{ margin: "2px 0 4px", fontSize: "1rem" }}>{ann.title}</h3>
                    <p className="muted" style={{ margin: 0, fontSize: "0.9rem" }}>{ann.short_description}</p>
                  </div>
                ))}
              </div>
            )}
            {advisories.slice(0, 2).map((adv) => (
              <div className="card" key={adv.id} style={{ marginBottom: 12, padding: 16 }}>
                <span className="pill" style={{ marginBottom: 6 }}>
                  {adv.crop_name} · {adv.disease_name}
                </span>
                <h3 style={{ margin: "4px 0 6px", fontSize: "1.02rem" }}>{adv.title}</h3>
                <p className="muted" style={{ margin: 0 }}>{adv.content.slice(0, 140)}…</p>
              </div>
            ))}
            <Link className="btn-outline" href={`/${lang}/advisories`}>
              {t.nav.advisories} →
            </Link>
          </div>
        </div>
      </section>

      {/* BLOG + MULTILINGUAL + FINAL DOWNLOAD CTA */}
      <section className="section">
        <div className="container">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10, marginBottom: 20 }}>
            <h2 className="section-title" style={{ margin: 0 }}>{t.sections.latestBlogsTitle}</h2>
            <Link className="link-primary" href={`/${lang}/blog`}>
              {t.sections.viewAll} →
            </Link>
          </div>
          {blogs.items.length === 0 ? (
            <div className="card" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 16 }}>
              <p className="muted" style={{ margin: 0 }}>{t.blog.empty}</p>
              <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                <Link className="btn-outline btn-sm" href={`/${lang}/diseases`}>{t.nav.diseases}</Link>
                <Link className="btn-outline btn-sm" href={`/${lang}/advisories`}>{t.nav.advisories}</Link>
              </div>
            </div>
          ) : (
            <div className="grid">
              {blogs.items.map((post) => (
                <article className="card card-interactive" key={post.id}>
                  <h3 style={{ marginTop: 0 }}>
                    <Link className="link-primary" href={`/${lang}/blog/${post.slug}`}>
                      {post.title}
                    </Link>
                  </h3>
                  <p className="muted" style={{ marginBottom: 0 }}>{post.summary ?? ""}</p>
                </article>
              ))}
            </div>
          )}

          {/* MULTILINGUAL + DOWNLOAD CONVERSION */}
          <div className="bento-grid" style={{ marginTop: 40 }}>
            <div className="card bento-span-5">
              <span className="section-kicker">{c.langKicker}</span>
              <h3 style={{ marginTop: 0, fontSize: "1.35rem" }}>{c.langTitle}</h3>
              <p className="muted">{c.langBody}</p>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                <Link className="btn-outline btn-sm" href="/mr">मराठी</Link>
                <Link className="btn-outline btn-sm" href="/hi">हिंदी</Link>
                <Link className="btn-outline btn-sm" href="/en">English</Link>
              </div>
            </div>

            <div className="card bento-span-7" style={{ display: "flex", gap: 20, alignItems: "center", flexWrap: "wrap" }}>
              <img
                src="/brand/app-icon.png"
                alt="CropDoctor AI App Icon"
                width={84}
                height={84}
                style={{ borderRadius: 20, flexShrink: 0 }}
              />
              <div style={{ flex: "1 1 260px" }}>
                <h3 style={{ marginTop: 0, fontSize: "1.35rem" }}>{t.sections.downloadTitle}</h3>
                <p className="muted" style={{ marginBottom: 14 }}>{t.sections.downloadBody}</p>
                <div className="cta-row">
                  <a
                    className="btn btn-sm"
                    href="/download/cropdoctor-ai-latest.apk"
                    download="cropdoctor-ai-latest.apk"
                  >
                    {t.sections.downloadCta}
                  </a>
                  <Link className="btn-outline btn-sm" href={`/${lang}/download`}>
                    {t.nav.download}
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
