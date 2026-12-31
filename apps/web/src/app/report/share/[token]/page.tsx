import Link from "next/link";
import { API_BASE_URL } from "@/lib/publicApi";

interface SharedReportResponse {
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
    symptoms: string[];
    immediate_actions: string[];
    organic_treatments: string[];
    chemical_guidance: {
      applicable: boolean;
      note: string;
      safety_precautions: string[];
      expert_consultation_advice: string;
    };
    safety_disclaimer: string;
  };
}

async function fetchSharedReport(token: string): Promise<SharedReportResponse | null> {
  try {
    const res = await fetch(
      `${API_BASE_URL}/public/shared-reports/${encodeURIComponent(token)}`,
      { cache: "no-store" },
    );
    if (!res.ok) return null;
    return (await res.json()) as SharedReportResponse;
  } catch {
    return null;
  }
}

export default async function SharedReportPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const data = await fetchSharedReport(token);

  if (!data) {
    return (
      <main className="container" style={{ paddingBlock: 64, maxWidth: 680 }}>
        <div className="card" style={{ textAlign: "center", padding: 32 }}>
          <h1 style={{ marginTop: 0, color: "#14532D" }}>CropDoctor AI</h1>
          <p style={{ color: "#4B6350" }}>
            This shared report link is invalid or has expired.
          </p>
          <Link href="/mr" className="btn" style={{ textDecoration: "none" }}>
            Visit CropDoctor AI
          </Link>
        </div>
      </main>
    );
  }

  const r = data.report;

  return (
    <main className="container" style={{ paddingBlock: 40, maxWidth: 760 }}>
      <div className="card" style={{ padding: 28, borderRadius: 20 }}>
        <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 8 }}>
          <span style={{ fontWeight: 700, color: "#14532D" }}>CropDoctor AI</span>
          <span style={{ color: "#4B6350", fontSize: "0.9rem" }}>
            {data.scan_date.slice(0, 10)}
          </span>
        </div>

        <h1 style={{ marginTop: 12, marginBottom: 6, color: "#111827" }}>
          {r.localized_title}
        </h1>
        {r.scientific_name && (
          <p style={{ marginTop: 0, color: "#4B6350", fontStyle: "italic" }}>
            {r.scientific_name}
          </p>
        )}

        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 16 }}>
          {data.crop_name && (
            <span className="badge">{data.crop_name}</span>
          )}
          <span className="badge">{r.category}</span>
          <span className="badge">Severity: {r.severity_level}</span>
          {data.confidence !== null && (
            <span className="badge">AI Confidence: {Math.round(data.confidence * 100)}%</span>
          )}
        </div>

        <p style={{ fontSize: "1.05rem", lineHeight: 1.6, color: "#111827" }}>{r.summary}</p>
        <p style={{ color: "#4B6350", fontSize: "0.95rem" }}>{r.severity_reason}</p>

        {r.symptoms.length > 0 && (
          <section style={{ marginTop: 20 }}>
            <h2 style={{ fontSize: "1.1rem", color: "#14532D" }}>Symptoms</h2>
            <ul>
              {r.symptoms.map((item, i) => (
                <li key={i}>{item}</li>
              ))}
            </ul>
          </section>
        )}

        {r.immediate_actions.length > 0 && (
          <section style={{ marginTop: 16 }}>
            <h2 style={{ fontSize: "1.1rem", color: "#14532D" }}>Immediate Actions</h2>
            <ul>
              {r.immediate_actions.map((item, i) => (
                <li key={i}>{item}</li>
              ))}
            </ul>
          </section>
        )}

        {r.organic_treatments.length > 0 && (
          <section style={{ marginTop: 16 }}>
            <h2 style={{ fontSize: "1.1rem", color: "#14532D" }}>Organic &amp; Preventive Guidance</h2>
            <ul>
              {r.organic_treatments.map((item, i) => (
                <li key={i}>{item}</li>
              ))}
            </ul>
          </section>
        )}

        <section style={{ marginTop: 16, padding: 14, borderRadius: 12, background: "#FFFBEB", border: "1px solid #FDE68A" }}>
          <strong style={{ color: "#92400E" }}>Safety &amp; Expert Guidance</strong>
          <p style={{ margin: "6px 0 0", color: "#78350F", fontSize: "0.92rem" }}>
            {r.chemical_guidance.note} {r.chemical_guidance.expert_consultation_advice}
          </p>
          <p style={{ margin: "6px 0 0", color: "#78350F", fontSize: "0.88rem" }}>
            {r.safety_disclaimer}
          </p>
        </section>
      </div>
    </main>
  );
}
