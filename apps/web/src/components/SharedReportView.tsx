import Link from "next/link";

export interface SharedReportPayload {
  scan_date: string;
  crop_name: string | null;
  confidence: number | null;
  is_low_confidence: boolean;
  expires_at: string;
  report: {
    language: "en" | "hi" | "mr";
    localized_title: string;
    scientific_name: string | null;
    category: string;
    severity_level: string;
    severity_reason: string;
    affected_part: string;
    summary: string;
    confidence_explanation?: string;
    requires_expert_confirmation?: boolean;
    problem_overview?: string;
    symptoms: string[];
    possible_causes?: string[];
    crop_impact?: string[];
    immediate_actions: string[];
    organic_treatments: string[];
    chemical_guidance: {
      applicable: boolean;
      note: string;
      active_ingredient?: string | null;
      purpose?: string | null;
      application_method?: string | null;
      safety_precautions: string[];
      expert_consultation_advice: string;
    };
    next_action_plan?: {
      immediate: string[];
      next_3_days: string[];
      next_7_days: string[];
      follow_up: string;
    };
    safety_disclaimer: string;
  };
}

const LABELS = {
  en: {
    invalidTitle: "Report Link Unavailable",
    invalidBody: "This shared report link is invalid, has expired, or was revoked by the farmer.",
    visitSite: "Visit CropDoctor AI",
    reportSubtitle: "Crop Health Screening Report",
    severity: "Severity",
    confidence: "AI Confidence",
    expertNotice: "Expert confirmation recommended before chemical spraying.",
    firstActionTitle: "What Should I Do First?",
    understandTitle: "Understand the Problem",
    symptoms: "Observed Symptoms",
    causes: "Possible Causes",
    impact: "Potential Crop Impact",
    treatmentTitle: "How to Treat It",
    immediateActions: "Immediate Actions",
    organicCare: "Organic & Preventive Care",
    chemicalSafety: "Agricultural Medicine & Safety",
    actionPlanTitle: "What Next? — Action Plan",
    today: "Today",
    next3Days: "Next 3 Days",
    next7Days: "Next 7 Days",
    followUp: "Follow-up Inspection",
    disclaimerTitle: "Important Guidance",
  },
  hi: {
    invalidTitle: "रिपोर्ट लिंक उपलब्ध नहीं है",
    invalidBody: "यह साझा किया गया रिपोर्ट लिंक अमान्य है, समाप्त हो गया है, या किसान द्वारा रद्द कर दिया गया है।",
    visitSite: "CropDoctor AI पर जाएं",
    reportSubtitle: "फसल स्वास्थ्य जांच रिपोर्ट",
    severity: "गंभीरता",
    confidence: "AI विश्वास स्तर",
    expertNotice: "रासायनिक छिड़काव से पहले कृषि विशेषज्ञ की सलाह लें।",
    firstActionTitle: "सबसे पहले क्या करें?",
    understandTitle: "समस्या को समझें",
    symptoms: "दिखने वाले लक्षण",
    causes: "संभावित कारण",
    impact: "फसल पर प्रभाव",
    treatmentTitle: "उपचार कैसे करें?",
    immediateActions: "तुरंत करने योग्य उपाय",
    organicCare: "जैविक और रोकथाम उपाय",
    chemicalSafety: "कृषि दवा और सुरक्षा सावधानियां",
    actionPlanTitle: "आगे क्या करें? — कार्य योजना",
    today: "आज",
    next3Days: "अगले 3 दिन",
    next7Days: "अगले 7 दिन",
    followUp: "पुनः जांच",
    disclaimerTitle: "महत्वपूर्ण सूचना",
  },
  mr: {
    invalidTitle: "अहवाल लिंक उपलब्ध नाही",
    invalidBody: "हा शेअर केलेला अहवाल लिंक अवैध आहे, कालबाह्य झाला आहे, किंवा शेतकऱ्याने रद्द केला आहे.",
    visitSite: "CropDoctor AI ला भेट द्या",
    reportSubtitle: "पीक आरोग्य तपासणी अहवाल",
    severity: "तीव्रता",
    confidence: "AI विश्वास पातळी",
    expertNotice: "रासायनिक फवारणीपूर्वी कृषी तज्ज्ञांचा सल्ला घ्या.",
    firstActionTitle: "सर्वात आधी काय करावे?",
    understandTitle: "समस्या समजून घ्या",
    symptoms: "दिसणारी लक्षणे",
    causes: "संभाव्य कारणे",
    impact: "पिकावर होणारा परिणाम",
    treatmentTitle: "उपचार कसे करावेत?",
    immediateActions: "तात्काळ उपाय",
    organicCare: "सेंद्रिय आणि प्रतिबंधात्मक काळजी",
    chemicalSafety: "कृषी औषध व सुरक्षितता सूचना",
    actionPlanTitle: "पुढे काय करावे? — कृती आराखडा",
    today: "आज",
    next3Days: "पुढील ३ दिवस",
    next7Days: "पुढील ७ दिवस",
    followUp: "पुढील तपासणी",
    disclaimerTitle: "महत्त्वाची सूचना",
  },
} as const;

export function SharedReportView({ data }: { data: SharedReportPayload | null }) {
  if (!data) {
    const t = LABELS.mr;
    return (
      <main className="container" style={{ paddingBlock: 64, maxWidth: 640 }}>
        <div className="card" style={{ textAlign: "center", padding: 32, borderRadius: 20 }}>
          <h1 style={{ marginTop: 0, color: "#14532D", fontSize: "1.5rem" }}>{t.invalidTitle}</h1>
          <p style={{ color: "#4B6350", lineHeight: 1.6 }}>{t.invalidBody}</p>
          <p style={{ color: "#6B7280", fontSize: "0.9rem" }}>{LABELS.en.invalidBody}</p>
          <Link href="/mr" className="btn" style={{ textDecoration: "none", display: "inline-block", marginTop: 12 }}>
            {t.visitSite}
          </Link>
        </div>
      </main>
    );
  }

  const r = data.report;
  const lang = r.language in LABELS ? r.language : "en";
  const t = LABELS[lang];
  const firstAction =
    r.immediate_actions?.[0] ||
    r.next_action_plan?.immediate?.[0] ||
    null;

  return (
    <main className="container" style={{ paddingBlock: 28, maxWidth: 760 }}>
      <article
        className="card"
        style={{
          padding: 0,
          borderRadius: 24,
          overflow: "hidden",
          border: "1px solid #DCE7DE",
          background: "#FFFFFF",
        }}
      >
        <header
          style={{
            background: "linear-gradient(135deg, #14532D 0%, #166534 100%)",
            color: "#FFFFFF",
            padding: "22px 24px",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: 12,
          }}
        >
          <div>
            <div style={{ fontWeight: 700, fontSize: "1.1rem" }}>CropDoctor AI</div>
            <div style={{ color: "#D1FAE5", fontSize: "0.9rem" }}>{t.reportSubtitle}</div>
          </div>
          <div style={{ color: "#D1FAE5", fontSize: "0.9rem", fontWeight: 500 }}>
            {data.scan_date.slice(0, 10)}
          </div>
        </header>

        <div style={{ padding: 24, display: "grid", gap: 18 }}>
          {/* 1. What Was Found */}
          <section>
            <h1 style={{ margin: 0, color: "#111827", fontSize: "1.6rem", lineHeight: 1.3 }}>
              {r.localized_title}
            </h1>
            {r.scientific_name && (
              <p style={{ margin: "4px 0 0", color: "#4B6350", fontStyle: "italic", fontSize: "0.95rem" }}>
                {r.scientific_name}
              </p>
            )}

            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 12 }}>
              {data.crop_name && <span className="badge">{data.crop_name}</span>}
              {r.category && <span className="badge">{r.category}</span>}
              {r.severity_level && (
                <span className="badge">
                  {t.severity}: {r.severity_level}
                </span>
              )}
              {data.confidence !== null && (
                <span className="badge">
                  {t.confidence}: {Math.round(data.confidence * 100)}%
                </span>
              )}
            </div>

            <p style={{ marginTop: 14, marginBottom: 6, fontSize: "1.03rem", lineHeight: 1.65, color: "#1F2937" }}>
              {r.summary}
            </p>
            {r.confidence_explanation && (
              <p style={{ margin: "6px 0 0", color: "#4B6350", fontSize: "0.92rem" }}>
                {r.confidence_explanation}
              </p>
            )}
            {(r.requires_expert_confirmation || data.is_low_confidence) && (
              <div
                style={{
                  marginTop: 12,
                  padding: "10px 14px",
                  borderRadius: 12,
                  background: "#FFFBEB",
                  border: "1px solid #FDE68A",
                  color: "#92400E",
                  fontSize: "0.9rem",
                  fontWeight: 500,
                }}
              >
                {t.expertNotice}
              </div>
            )}
          </section>

          {/* 2. What Should I Do First? */}
          {firstAction && (
            <section
              style={{
                padding: 18,
                borderRadius: 16,
                background: "#F0FDF4",
                border: "1px solid #86EFAC",
              }}
            >
              <div style={{ fontWeight: 700, color: "#14532D", fontSize: "1.05rem", marginBottom: 6 }}>
                {t.firstActionTitle}
              </div>
              <div style={{ color: "#14532D", fontSize: "1rem", lineHeight: 1.55 }}>{firstAction}</div>
            </section>
          )}

          {/* 3. How to Treat It */}
          {(r.immediate_actions.length > 0 ||
            r.organic_treatments.length > 0 ||
            r.chemical_guidance.note ||
            r.chemical_guidance.safety_precautions.length > 0) && (
            <section style={{ padding: 18, borderRadius: 16, border: "1px solid #DCE7DE", background: "#FAFDFB" }}>
              <h2 style={{ margin: "0 0 12px", fontSize: "1.15rem", color: "#14532D" }}>{t.treatmentTitle}</h2>

              {r.immediate_actions.length > 0 && (
                <div style={{ marginBottom: 12 }}>
                  <h3 style={{ margin: "0 0 6px", fontSize: "0.98rem", color: "#166534" }}>{t.immediateActions}</h3>
                  <ul style={{ margin: 0, paddingLeft: 20, lineHeight: 1.6 }}>
                    {r.immediate_actions.map((item, i) => (
                      <li key={i}>{item}</li>
                    ))}
                  </ul>
                </div>
              )}

              {r.organic_treatments.length > 0 && (
                <div style={{ marginBottom: 12 }}>
                  <h3 style={{ margin: "0 0 6px", fontSize: "0.98rem", color: "#166534" }}>{t.organicCare}</h3>
                  <ul style={{ margin: 0, paddingLeft: 20, lineHeight: 1.6 }}>
                    {r.organic_treatments.map((item, i) => (
                      <li key={i}>{item}</li>
                    ))}
                  </ul>
                </div>
              )}

              <div
                style={{
                  padding: 14,
                  borderRadius: 12,
                  background: "#FFFBEB",
                  border: "1px solid #FDE68A",
                }}
              >
                <strong style={{ color: "#92400E" }}>{t.chemicalSafety}</strong>
                {r.chemical_guidance.applicable && r.chemical_guidance.active_ingredient && (
                  <p style={{ margin: "6px 0 0", color: "#78350F", fontWeight: 600 }}>
                    • {r.chemical_guidance.active_ingredient}
                  </p>
                )}
                {r.chemical_guidance.note && (
                  <p style={{ margin: "6px 0 0", color: "#78350F", fontSize: "0.93rem" }}>
                    {r.chemical_guidance.note}
                  </p>
                )}
                {r.chemical_guidance.safety_precautions.length > 0 && (
                  <ul style={{ margin: "6px 0 0", paddingLeft: 18, color: "#78350F", fontSize: "0.9rem" }}>
                    {r.chemical_guidance.safety_precautions.map((p, i) => (
                      <li key={i}>{p}</li>
                    ))}
                  </ul>
                )}
                {r.chemical_guidance.expert_consultation_advice && (
                  <p style={{ margin: "6px 0 0", color: "#92400E", fontSize: "0.88rem", fontWeight: 500 }}>
                    {r.chemical_guidance.expert_consultation_advice}
                  </p>
                )}
              </div>
            </section>
          )}

          {/* 4. Understand the Problem */}
          {(r.problem_overview ||
            r.symptoms.length > 0 ||
            (r.possible_causes?.length ?? 0) > 0 ||
            (r.crop_impact?.length ?? 0) > 0) && (
            <section style={{ padding: 18, borderRadius: 16, border: "1px solid #DCE7DE" }}>
              <h2 style={{ margin: "0 0 10px", fontSize: "1.15rem", color: "#14532D" }}>{t.understandTitle}</h2>
              {r.problem_overview && <p style={{ margin: "0 0 10px", lineHeight: 1.6 }}>{r.problem_overview}</p>}
              {r.symptoms.length > 0 && (
                <div style={{ marginBottom: 10 }}>
                  <h3 style={{ margin: "0 0 4px", fontSize: "0.96rem", color: "#166534" }}>{t.symptoms}</h3>
                  <ul style={{ margin: 0, paddingLeft: 20, lineHeight: 1.55 }}>
                    {r.symptoms.map((s, i) => (
                      <li key={i}>{s}</li>
                    ))}
                  </ul>
                </div>
              )}
              {r.possible_causes && r.possible_causes.length > 0 && (
                <div style={{ marginBottom: 10 }}>
                  <h3 style={{ margin: "0 0 4px", fontSize: "0.96rem", color: "#166534" }}>{t.causes}</h3>
                  <ul style={{ margin: 0, paddingLeft: 20, lineHeight: 1.55 }}>
                    {r.possible_causes.map((c, i) => (
                      <li key={i}>{c}</li>
                    ))}
                  </ul>
                </div>
              )}
              {r.crop_impact && r.crop_impact.length > 0 && (
                <div>
                  <h3 style={{ margin: "0 0 4px", fontSize: "0.96rem", color: "#166534" }}>{t.impact}</h3>
                  <ul style={{ margin: 0, paddingLeft: 20, lineHeight: 1.55 }}>
                    {r.crop_impact.map((imp, i) => (
                      <li key={i}>{imp}</li>
                    ))}
                  </ul>
                </div>
              )}
            </section>
          )}

          {/* 5. Action Plan */}
          {r.next_action_plan &&
            (r.next_action_plan.immediate.length > 0 ||
              r.next_action_plan.next_3_days.length > 0 ||
              r.next_action_plan.next_7_days.length > 0 ||
              r.next_action_plan.follow_up) && (
              <section style={{ padding: 18, borderRadius: 16, border: "1px solid #DCE7DE" }}>
                <h2 style={{ margin: "0 0 10px", fontSize: "1.15rem", color: "#14532D" }}>{t.actionPlanTitle}</h2>
                {r.next_action_plan.immediate.length > 0 && (
                  <div style={{ marginBottom: 10 }}>
                    <h3 style={{ margin: "0 0 4px", fontSize: "0.95rem", color: "#166534" }}>{t.today}</h3>
                    <ul style={{ margin: 0, paddingLeft: 20 }}>
                      {r.next_action_plan.immediate.map((a, i) => (
                        <li key={i}>{a}</li>
                      ))}
                    </ul>
                  </div>
                )}
                {r.next_action_plan.next_3_days.length > 0 && (
                  <div style={{ marginBottom: 10 }}>
                    <h3 style={{ margin: "0 0 4px", fontSize: "0.95rem", color: "#166534" }}>{t.next3Days}</h3>
                    <ul style={{ margin: 0, paddingLeft: 20 }}>
                      {r.next_action_plan.next_3_days.map((a, i) => (
                        <li key={i}>{a}</li>
                      ))}
                    </ul>
                  </div>
                )}
                {r.next_action_plan.next_7_days.length > 0 && (
                  <div style={{ marginBottom: 10 }}>
                    <h3 style={{ margin: "0 0 4px", fontSize: "0.95rem", color: "#166534" }}>{t.next7Days}</h3>
                    <ul style={{ margin: 0, paddingLeft: 20 }}>
                      {r.next_action_plan.next_7_days.map((a, i) => (
                        <li key={i}>{a}</li>
                      ))}
                    </ul>
                  </div>
                )}
                {r.next_action_plan.follow_up && (
                  <p style={{ margin: "8px 0 0", color: "#14532D", fontWeight: 600 }}>
                    {t.followUp}: {r.next_action_plan.follow_up}
                  </p>
                )}
              </section>
            )}

          {/* Disclaimer */}
          <footer style={{ padding: 14, borderRadius: 12, background: "#F8FAFC", color: "#475569", fontSize: "0.86rem" }}>
            <strong>{t.disclaimerTitle}:</strong> {r.safety_disclaimer}
          </footer>
        </div>
      </article>
    </main>
  );
}
