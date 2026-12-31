import { FastifyInstance } from "fastify";
import { NodeApiConfig } from "../config/env.js";
import { AuthenticatedUser } from "../middleware/auth.js";
import { createUserSupabaseClient } from "../repositories/supabaseClient.js";
import { WeatherService, WeatherSnapshot } from "../services/weatherService.js";
import { throwSupabaseDbError } from "../utils/errors.js";

export interface CropLifecycleRecommendation {
  crop_id: string | null;
  crop_name: string;
  stage: string | null;
  category: "stage_guidance" | "weather_alert" | "scan_follow_up";
  title: string;
  guidance: string;
  uncertainty_note: string;
}

export interface IntelligenceOverviewResponse {
  total_farm_area: number;
  area_unit_summary: string;
  active_crops_count: number;
  total_expenses: number;
  total_income: number;
  net_balance: number;
  currency: string;
  activity_counts: Record<string, number>;
  crop_wise_expenses: Array<{ crop_name: string; total_expense: number }>;
  weather: WeatherSnapshot;
  recommendations: CropLifecycleRecommendation[];
}

function localizedStageTip(
  lang: string,
  cropName: string,
  stage: string | null,
): { title: string; guidance: string } {
  const s = (stage ?? "monitoring").toLowerCase();
  if (lang === "mr") {
    return {
      title: `${cropName} (${stage ?? "सक्रिय"}) — पीक अवस्था मार्गदर्शन`,
      guidance: s.includes("flower") || s.includes("fruit")
        ? "फुलोरा/फळधारणा अवस्थेत पाण्याचा ताण टाळा आणि नियमित पानांची तपासणी करा."
        : "पिकाची नियमित पाहणी करा, तण नियंत्रण ठेवा आणि मातीतील ओलाव्यानुसार पाणी द्या.",
    };
  }
  if (lang === "hi") {
    return {
      title: `${cropName} (${stage ?? "सक्रिय"}) — फसल अवस्था मार्गदर्शन`,
      guidance: s.includes("flower") || s.includes("fruit")
        ? "फूल और फल आने की अवस्था में नमी संतुलित रखें और पत्तियों की नियमित जांच करें।"
        : "फसल की नियमित निगरानी करें, खरपतवार नियंत्रण रखें और मिट्टी की नमी के अनुसार सिंचाई करें।",
    };
  }
  return {
    title: `${cropName} (${stage ?? "active"}) — Stage Guidance`,
    guidance: s.includes("flower") || s.includes("fruit")
      ? "Maintain even soil moisture during flowering/fruiting and inspect leaves for early stress."
      : "Monitor leaf health weekly, manage weeds, and irrigate based on soil moisture.",
  };
}

function uncertaintyNote(lang: string): string {
  if (lang === "mr") return "हे सामान्य मार्गदर्शन आहे; रासायनिक फवारणीपूर्वी कृषी अधिकारी / KVK चा सल्ला घ्या.";
  if (lang === "hi") return "यह सामान्य मार्गदर्शन है; रासायनिक उपचार से पहले कृषि अधिकारी / KVK से सलाह लें।";
  return "General advisory guidance only; consult a local agronomist or KVK before chemical intervention.";
}

export function registerIntelligenceRoutes(
  app: FastifyInstance,
  cfg: NodeApiConfig,
  authenticate: (authHeader: string | undefined) => Promise<AuthenticatedUser>,
  weatherService: WeatherService,
): void {
  app.get<{ Querystring: { farm_id?: string } }>(
    "/api/v1/intelligence/overview",
    async (request): Promise<IntelligenceOverviewResponse> => {
      const user = await authenticate(request.headers.authorization);
      const sb = createUserSupabaseClient(cfg, user.accessToken);

      const [profileRes, farmsRes, cropsRes, diaryRes, expensesRes, scansRes] = await Promise.all([
        sb
          .from("profiles")
          .select("preferred_language, district, state")
          .eq("id", user.userId)
          .maybeSingle(),
        sb
          .from("farms")
          .select("id, name, village, district, state, area, area_unit")
          .eq("owner_id", user.userId)
          .is("deleted_at", null),
        sb
          .from("crops")
          .select("id, crop_name, current_stage, status")
          .eq("owner_id", user.userId)
          .is("deleted_at", null),
        sb
          .from("farm_diary")
          .select("activity_type")
          .eq("owner_id", user.userId)
          .limit(500),
        sb
          .from("expenses")
          .select("crop_id, category, amount, currency")
          .eq("owner_id", user.userId)
          .limit(1000),
        sb
          .from("scan_reports")
          .select("crop_id, predicted_issue, is_low_confidence, review_status")
          .eq("owner_id", user.userId)
          .is("deleted_at", null)
          .order("created_at", { ascending: false })
          .limit(20),
      ]);

      for (const [tbl, res] of [
        ["profiles", profileRes],
        ["farms", farmsRes],
        ["crops", cropsRes],
        ["farm_diary", diaryRes],
        ["expenses", expensesRes],
        ["scan_reports", scansRes],
      ] as const) {
        if (res.error) throwSupabaseDbError(tbl, "select", res.error);
      }

      const profile = profileRes.data as {
        preferred_language?: string;
        district?: string | null;
        state?: string | null;
      } | null;
      const lang = profile?.preferred_language ?? "en";

      const farms = (farmsRes.data ?? []) as Array<{
        id: string;
        village: string | null;
        district: string | null;
        state: string | null;
        area: number | string | null;
        area_unit: string;
      }>;
      const selectedFarm = request.query.farm_id
        ? farms.find((f) => f.id === request.query.farm_id) ?? farms[0]
        : farms[0];

      let totalArea = 0;
      const unitSet = new Set<string>();
      for (const f of farms) {
        const n = Number(f.area ?? 0);
        if (Number.isFinite(n)) totalArea += n;
        if (f.area_unit) unitSet.add(f.area_unit);
      }

      const crops = (cropsRes.data ?? []) as Array<{
        id: string;
        crop_name: string;
        current_stage: string | null;
        status: string;
      }>;
      const activeCrops = crops.filter((c) => c.status === "active");
      const cropNameMap = new Map<string, string>(crops.map((c) => [c.id, c.crop_name]));

      const activityCounts: Record<string, number> = {};
      for (const d of (diaryRes.data ?? []) as Array<{ activity_type: string }>) {
        const key = d.activity_type.trim().toLowerCase() || "other";
        activityCounts[key] = (activityCounts[key] ?? 0) + 1;
      }

      let totalExpenses = 0;
      let totalIncome = 0;
      let currency = "INR";
      const cropExpMap = new Map<string, number>();

      for (const e of (expensesRes.data ?? []) as Array<{
        crop_id: string | null;
        category: string;
        amount: number | string;
        currency: string;
      }>) {
        const amt = Number(e.amount ?? 0);
        if (!Number.isFinite(amt)) continue;
        if (e.currency) currency = e.currency;
        const cat = e.category.trim().toLowerCase();
        if (cat === "income" || cat === "harvest_income") {
          totalIncome += amt;
        } else {
          totalExpenses += amt;
          const label = (e.crop_id ? cropNameMap.get(e.crop_id) : null) ?? "General Farm";
          cropExpMap.set(label, (cropExpMap.get(label) ?? 0) + amt);
        }
      }

      const locationQuery =
        [selectedFarm?.district ?? profile?.district, selectedFarm?.state ?? profile?.state]
          .filter(Boolean)
          .join(", ") ||
        selectedFarm?.village ||
        null;
      const weather = await weatherService.fetchForLocation(locationQuery);

      const note = uncertaintyNote(lang);
      const recommendations: CropLifecycleRecommendation[] = [];

      for (const crop of activeCrops.slice(0, 4)) {
        const tip = localizedStageTip(lang, crop.crop_name, crop.current_stage);
        recommendations.push({
          crop_id: crop.id,
          crop_name: crop.crop_name,
          stage: crop.current_stage,
          category: "stage_guidance",
          title: tip.title,
          guidance: tip.guidance,
          uncertainty_note: note,
        });
      }

      if (weather.available && weather.humidity_pct !== null && weather.humidity_pct >= 80) {
        recommendations.push({
          crop_id: null,
          crop_name: "All Crops",
          stage: null,
          category: "weather_alert",
          title:
            lang === "mr"
              ? "उच्च आर्द्रता इशारा"
              : lang === "hi"
                ? "उच्च नमी चेतावनी"
                : "High Humidity Alert",
          guidance:
            lang === "mr"
              ? `सध्याची आर्द्रता ${weather.humidity_pct}% आहे. बुरशीजन्य रोगांच्या लक्षणांसाठी पानांची पाहणी करा.`
              : lang === "hi"
                ? `वर्तमान नमी ${weather.humidity_pct}% है। फफूंद रोग के शुरुआती लक्षणों के लिए पत्तियों की जांच करें।`
                : `Current humidity is ${weather.humidity_pct}%. Inspect foliage for early fungal leaf spots and avoid overhead irrigation late in the day.`,
          uncertainty_note: note,
        });
      }

      const latestScan = (scansRes.data ?? [])[0] as
        | { crop_id: string | null; predicted_issue: string; is_low_confidence: boolean }
        | undefined;
      if (latestScan) {
        const cName = (latestScan.crop_id ? cropNameMap.get(latestScan.crop_id) : null) ?? "Crop";
        recommendations.push({
          crop_id: latestScan.crop_id,
          crop_name: cName,
          stage: null,
          category: "scan_follow_up",
          title:
            lang === "mr"
              ? `मागील स्कॅन फॉलो-अप: ${latestScan.predicted_issue}`
              : lang === "hi"
                ? `पिछला स्कैन फॉलो-अप: ${latestScan.predicted_issue}`
                : `Recent Scan Follow-Up: ${latestScan.predicted_issue}`,
          guidance: latestScan.is_low_confidence
            ? "Previous scan had low confidence. Capture a clear, well-lit close-up of a single leaf for follow-up."
            : "Record a follow-up observation in 3–5 days to track whether leaf symptoms improve or spread.",
          uncertainty_note: note,
        });
      }

      return {
        total_farm_area: Number(totalArea.toFixed(2)),
        area_unit_summary: unitSet.size === 1 ? [...unitSet][0] : "mixed",
        active_crops_count: activeCrops.length,
        total_expenses: Number(totalExpenses.toFixed(2)),
        total_income: Number(totalIncome.toFixed(2)),
        net_balance: Number((totalIncome - totalExpenses).toFixed(2)),
        currency,
        activity_counts: activityCounts,
        crop_wise_expenses: [...cropExpMap.entries()]
          .sort(([, a], [, b]) => b - a)
          .map(([crop_name, total_expense]) => ({
            crop_name,
            total_expense: Number(total_expense.toFixed(2)),
          })),
        weather,
        recommendations,
      };
    },
  );
}
