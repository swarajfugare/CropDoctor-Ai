import { FastifyInstance } from "fastify";
import { NodeApiConfig } from "../config/env.js";
import { AuthenticatedUser } from "../middleware/auth.js";
import { createUserSupabaseClient } from "../repositories/supabaseClient.js";
import { isoDateSchema, uuidSchema } from "../schemas/api.js";
import { calculateFinancialSummary, isIncomeCategory } from "../services/financeIntelligence.js";
import { WeatherService, WeatherSnapshot } from "../services/weatherService.js";
import { throwSupabaseDbError, ValidationError } from "../utils/errors.js";

function escapeCsvCell(value: unknown): string {
  if (value === null || value === undefined) return "";
  let str = String(value);
  if (/^[=+\-@\t\r]/.test(str)) str = `'${str}`;
  if (/[",\n\r]/.test(str)) return `"${str.replace(/"/g, '""')}"`;
  return str;
}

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

  app.get<{ Querystring: { date_from?: string; date_to?: string; farm_id?: string } }>(
    "/api/v1/finance/summary",
    async (request) => {
      const user = await authenticate(request.headers.authorization);
      const { date_from, date_to, farm_id } = request.query;
      if (date_from && !isoDateSchema.safeParse(date_from).success) {
        throw new ValidationError("Invalid date_from (expected YYYY-MM-DD)");
      }
      if (date_to && !isoDateSchema.safeParse(date_to).success) {
        throw new ValidationError("Invalid date_to (expected YYYY-MM-DD)");
      }
      if (date_from && date_to && date_to < date_from) {
        throw new ValidationError("date_to cannot be earlier than date_from");
      }
      if (farm_id && !uuidSchema.safeParse(farm_id).success) {
        throw new ValidationError("Invalid farm_id UUID");
      }

      const sb = createUserSupabaseClient(cfg, user.accessToken);
      let expQ = sb
        .from("expenses")
        .select("crop_id, category, amount, currency, expense_date")
        .eq("owner_id", user.userId)
        .limit(1000);
      if (farm_id) expQ = expQ.eq("farm_id", farm_id);
      if (date_from) expQ = expQ.gte("expense_date", date_from);
      if (date_to) expQ = expQ.lte("expense_date", date_to);

      const [expRes, cropsRes] = await Promise.all([
        expQ,
        sb.from("crops").select("id, crop_name").eq("owner_id", user.userId).is("deleted_at", null),
      ]);
      if (expRes.error) throwSupabaseDbError("expenses", "select", expRes.error);
      if (cropsRes.error) throwSupabaseDbError("crops", "select", cropsRes.error);

      return calculateFinancialSummary(
        (expRes.data ?? []) as Array<{
          crop_id: string | null;
          category: string;
          amount: number | string;
          currency: string;
          expense_date: string;
        }>,
        (cropsRes.data ?? []) as Array<{ id: string; crop_name: string }>,
      );
    },
  );

  app.get("/api/v1/finance/export.csv", async (request, reply) => {
    const user = await authenticate(request.headers.authorization);
    const sb = createUserSupabaseClient(cfg, user.accessToken);
    const [expRes, cropsRes] = await Promise.all([
      sb
        .from("expenses")
        .select("expense_date, category, crop_id, amount, currency, notes")
        .eq("owner_id", user.userId)
        .order("expense_date", { ascending: false })
        .limit(1000),
      sb.from("crops").select("id, crop_name").eq("owner_id", user.userId).is("deleted_at", null),
    ]);
    if (expRes.error) throwSupabaseDbError("expenses", "select", expRes.error);
    if (cropsRes.error) throwSupabaseDbError("crops", "select", cropsRes.error);

    const cropMap = new Map(
      ((cropsRes.data ?? []) as Array<{ id: string; crop_name: string }>).map((c) => [c.id, c.crop_name]),
    );
    const lines = ["date,type,category,crop_name,amount,currency,notes"];
    for (const r of (expRes.data ?? []) as Array<{
      expense_date: string;
      category: string;
      crop_id: string | null;
      amount: number | string;
      currency: string;
      notes: string | null;
    }>) {
      const kind = isIncomeCategory(r.category) ? "income" : "expense";
      const cropName = (r.crop_id ? cropMap.get(r.crop_id) : null) ?? "General Farm";
      lines.push(
        [
          escapeCsvCell(r.expense_date),
          escapeCsvCell(kind),
          escapeCsvCell(r.category),
          escapeCsvCell(cropName),
          escapeCsvCell(r.amount),
          escapeCsvCell(r.currency),
          escapeCsvCell(r.notes ?? ""),
        ].join(","),
      );
    }
    return reply
      .header("Content-Type", "text/csv; charset=utf-8")
      .header("Content-Disposition", 'attachment; filename="cropdoctor-finance-ledger.csv"')
      .send(`${lines.join("\r\n")}\r\n`);
  });

  app.get<{ Querystring: { date_from?: string; date_to?: string } }>(
    "/api/v1/calendar",
    async (request) => {
      const user = await authenticate(request.headers.authorization);
      const { date_from, date_to } = request.query;
      if (date_from && !isoDateSchema.safeParse(date_from).success) {
        throw new ValidationError("Invalid date_from (expected YYYY-MM-DD)");
      }
      if (date_to && !isoDateSchema.safeParse(date_to).success) {
        throw new ValidationError("Invalid date_to (expected YYYY-MM-DD)");
      }

      const sb = createUserSupabaseClient(cfg, user.accessToken);
      const [cropsRes, diaryRes, scansRes, followUpsRes] = await Promise.all([
        sb
          .from("crops")
          .select("id, crop_name, sowing_date, current_stage, status")
          .eq("owner_id", user.userId)
          .is("deleted_at", null),
        sb
          .from("farm_diary")
          .select("id, activity_type, activity_date, notes, crop_id")
          .eq("owner_id", user.userId)
          .order("activity_date", { ascending: false })
          .limit(200),
        sb
          .from("scan_reports")
          .select("id, predicted_issue, created_at, crop_id")
          .eq("owner_id", user.userId)
          .is("deleted_at", null)
          .order("created_at", { ascending: false })
          .limit(100),
        sb
          .from("follow_up_records")
          .select("id, observed_status, notes, created_at, crop_id")
          .eq("owner_id", user.userId)
          .order("created_at", { ascending: false })
          .limit(100),
      ]);

      for (const [tbl, res] of [
        ["crops", cropsRes],
        ["farm_diary", diaryRes],
        ["scan_reports", scansRes],
        ["follow_up_records", followUpsRes],
      ] as const) {
        if (res.error) throwSupabaseDbError(tbl, "select", res.error);
      }

      const cropMap = new Map(
        ((cropsRes.data ?? []) as Array<{ id: string; crop_name: string }>).map((c) => [c.id, c.crop_name]),
      );
      const events: Array<{
        id: string;
        event_date: string;
        event_type: string;
        title: string;
        crop_name: string | null;
        notes: string | null;
      }> = [];

      for (const c of (cropsRes.data ?? []) as Array<{
        id: string;
        crop_name: string;
        sowing_date: string | null;
        current_stage: string | null;
      }>) {
        if (c.sowing_date) {
          events.push({
            id: `sowing-${c.id}`,
            event_date: c.sowing_date,
            event_type: "sowing",
            title: `Sowing: ${c.crop_name}`,
            crop_name: c.crop_name,
            notes: c.current_stage ? `Stage: ${c.current_stage}` : null,
          });
        }
      }
      for (const d of (diaryRes.data ?? []) as Array<{
        id: string;
        activity_type: string;
        activity_date: string;
        notes: string | null;
        crop_id: string | null;
      }>) {
        events.push({
          id: d.id,
          event_date: d.activity_date,
          event_type: d.activity_type,
          title: d.activity_type,
          crop_name: d.crop_id ? (cropMap.get(d.crop_id) ?? null) : null,
          notes: d.notes,
        });
      }
      for (const s of (scansRes.data ?? []) as Array<{
        id: string;
        predicted_issue: string;
        created_at: string;
        crop_id: string | null;
      }>) {
        events.push({
          id: s.id,
          event_date: s.created_at.slice(0, 10),
          event_type: "scan",
          title: `Scan: ${s.predicted_issue}`,
          crop_name: s.crop_id ? (cropMap.get(s.crop_id) ?? null) : null,
          notes: null,
        });
      }
      for (const f of (followUpsRes.data ?? []) as Array<{
        id: string;
        observed_status: string;
        notes: string | null;
        created_at: string;
        crop_id: string;
      }>) {
        events.push({
          id: f.id,
          event_date: f.created_at.slice(0, 10),
          event_type: "follow_up",
          title: `Follow-up: ${f.observed_status}`,
          crop_name: cropMap.get(f.crop_id) ?? null,
          notes: f.notes,
        });
      }

      const filtered = events
        .filter((e) => !date_from || e.event_date >= date_from)
        .filter((e) => !date_to || e.event_date <= date_to)
        .sort((a, b) => b.event_date.localeCompare(a.event_date));

      return { total: filtered.length, events: filtered };
    },
  );
}
