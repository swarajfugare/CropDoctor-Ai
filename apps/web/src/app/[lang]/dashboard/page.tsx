"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { isLocale, Locale } from "@/lib/i18n";
import {
  clearWebSession,
  ensureFreshWebSession,
  WebAuthSession,
  webFetchJson,
} from "@/lib/webAuth";

interface FarmSummary {
  id: string;
  name: string;
  district: string | null;
  area: number | string | null;
  area_unit: string;
}

interface OverviewStats {
  total_farms?: number;
  total_plots?: number;
  total_crops?: number;
  total_scans?: number;
  pending_follow_ups?: number;
}

export default function WebFarmerDashboardPage() {
  const params = useParams<{ lang: string }>();
  const router = useRouter();
  const lang: Locale = params?.lang && isLocale(params.lang) ? params.lang : "mr";

  const [session, setSession] = useState<WebAuthSession | null>(null);
  const [farms, setFarms] = useState<FarmSummary[]>([]);
  const [overview, setOverview] = useState<OverviewStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      const active = await ensureFreshWebSession();
      if (!active) {
        router.replace(`/${lang}/login`);
        return;
      }
      if (!cancelled) setSession(active);
      try {
        const [farmsRes, overviewRes] = await Promise.all([
          webFetchJson<FarmSummary[]>("/farms"),
          webFetchJson<OverviewStats>("/reports/overview"),
        ]);
        if (!cancelled) {
          setFarms(Array.isArray(farmsRes) ? farmsRes : []);
          setOverview(overviewRes ?? null);
        }
      } catch (err) {
        if (!cancelled) {
          const msg = err instanceof Error ? err.message : "Failed to load dashboard.";
          if (msg.toLowerCase().includes("session expired")) {
            clearWebSession();
            router.replace(`/${lang}/login`);
            return;
          }
          setError(msg);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [lang, router]);

  function handleLogout() {
    clearWebSession();
    router.replace(`/${lang}/login`);
  }

  if (loading) {
    return (
      <section className="section">
        <div className="container">
          <div className="card" style={{ padding: 28 }}>
            Loading dashboard…
          </div>
        </div>
      </section>
    );
  }

  const profile = session?.profile;

  return (
    <section className="section">
      <div className="container" style={{ display: "grid", gap: 20 }}>
        <div className="card" style={{ padding: 24, display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 14 }}>
          <div>
            <h1 style={{ margin: "0 0 6px", fontSize: "1.65rem" }}>
              {profile?.full_name || session?.email || "Farmer Dashboard"}
            </h1>
            <div className="muted" style={{ fontSize: "0.92rem" }}>
              {session?.email}
              {profile?.phone ? ` · ${profile.phone}` : ""}
            </div>
          </div>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
            <Link className="btn-outline btn-sm" href={`/${lang}/download`}>
              Android App
            </Link>
            <button type="button" className="btn-outline btn-sm" onClick={handleLogout}>
              {lang === "mr" ? "लॉगआउट" : lang === "hi" ? "लॉगआउट" : "Sign Out"}
            </button>
          </div>
        </div>

        {error && (
          <div className="notice" style={{ background: "#fef2f2", borderColor: "#fecaca", color: "#991b1b" }}>
            {error}
          </div>
        )}

        <div className="bento-grid">
          <div className="card bento-span-3" style={{ padding: 20 }}>
            <div className="muted" style={{ fontSize: "0.85rem" }}>Farms</div>
            <div style={{ fontSize: "1.8rem", fontWeight: 700 }}>{overview?.total_farms ?? farms.length}</div>
          </div>
          <div className="card bento-span-3" style={{ padding: 20 }}>
            <div className="muted" style={{ fontSize: "0.85rem" }}>Plots</div>
            <div style={{ fontSize: "1.8rem", fontWeight: 700 }}>{overview?.total_plots ?? 0}</div>
          </div>
          <div className="card bento-span-3" style={{ padding: 20 }}>
            <div className="muted" style={{ fontSize: "0.85rem" }}>Crops</div>
            <div style={{ fontSize: "1.8rem", fontWeight: 700 }}>{overview?.total_crops ?? 0}</div>
          </div>
          <div className="card bento-span-3" style={{ padding: 20 }}>
            <div className="muted" style={{ fontSize: "0.85rem" }}>Scans</div>
            <div style={{ fontSize: "1.8rem", fontWeight: 700 }}>{overview?.total_scans ?? 0}</div>
          </div>
        </div>

        <div className="card" style={{ padding: 24 }}>
          <h2 style={{ margin: "0 0 12px", fontSize: "1.2rem" }}>
            {lang === "mr" ? "तुमची शेते" : lang === "hi" ? "आपके खेत" : "Your Farms"}
          </h2>
          {farms.length === 0 ? (
            <p className="muted" style={{ margin: 0 }}>
              {lang === "mr"
                ? "अद्याप कोणतेही शेत नोंदवलेले नाही. CropDoctor AI अँड्रॉइड ॲपमधून तुमचे शेत व पीक जोडा."
                : lang === "hi"
                  ? "अभी कोई खेत पंजीकृत नहीं है। CropDoctor AI एंड्रॉइड ऐप से अपना खेत और फसल जोड़ें।"
                  : "No farms registered yet. Add your farms and crops in the CropDoctor AI Android app or sync your records."}
            </p>
          ) : (
            <div style={{ display: "grid", gap: 10 }}>
              {farms.map((f) => (
                <div
                  key={f.id}
                  style={{
                    border: "1px solid var(--border)",
                    borderRadius: 12,
                    padding: 12,
                    display: "flex",
                    justifyContent: "space-between",
                    flexWrap: "wrap",
                    gap: 8,
                  }}
                >
                  <strong>{f.name}</strong>
                  <span className="muted">
                    {f.district ? `${f.district} · ` : ""}
                    {f.area != null ? `${f.area} ${f.area_unit}` : ""}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
