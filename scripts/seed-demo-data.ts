/**
 * CropDoctor AI — Idempotent Demonstration Data Seeder
 *
 * SAFETY:
 * - Defaults to --dry-run unless --apply AND DEMO_SEED_CONFIRM=true are set.
 * - Uses deterministic UUIDv5 identifiers and reserved .test emails + +9190000001xx phones.
 * - Never modifies, truncates, or deletes genuine farmer records.
 * - Never hardcodes passwords or service-role keys in source code.
 *
 * Usage (from services/api-node):
 *   npx tsx ../../scripts/seed-demo-data.ts --dry-run
 *   DEMO_SEED_CONFIRM=true npx tsx ../../scripts/seed-demo-data.ts --apply
 */

import crypto from "node:crypto";
import path from "node:path";
import { fileURLToPath } from "node:url";

const DEMO_NAMESPACE = "6ba7b810-9dad-11d1-80b4-00c04fd430c8";

export function deterministicUuid(key: string): string {
  const nsBytes = Buffer.from(DEMO_NAMESPACE.replace(/-/g, ""), "hex");
  const hash = crypto.createHash("sha1").update(nsBytes).update(key).digest();
  hash[6] = (hash[6] & 0x0f) | 0x50;
  hash[8] = (hash[8] & 0x3f) | 0x80;
  const hex = hash.subarray(0, 16).toString("hex");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20, 32)}`;
}

export interface DemoFarmerSpec {
  index: number;
  email: string;
  full_name: string;
  phone: string;
  preferred_language: "mr" | "hi" | "en";
  village: string;
  taluka: string;
  district: string;
  state: string;
  pin_code: string;
  farm_name: string;
  farm_area: number;
  irrigation_type: string;
  soil_type: string;
  crops: Array<{ crop_name: string; variety: string; stage: string; sowing_date: string; area: number }>;
}

export const DEMO_FARMERS: DemoFarmerSpec[] = [
  {
    index: 1,
    email: "demo.farmer01@example.test",
    full_name: "राजेंद्र देशमुख (Demo)",
    phone: "+919000000101",
    preferred_language: "mr",
    village: "Baramati",
    taluka: "Baramati",
    district: "Pune",
    state: "Maharashtra",
    pin_code: "413102",
    farm_name: "Deshmukh Agro Demo Farm",
    farm_area: 6.5,
    irrigation_type: "Drip",
    soil_type: "Medium Black",
    crops: [
      { crop_name: "Sugarcane", variety: "Co 86032", stage: "Grand Growth", sowing_date: "2026-02-15", area: 3.5 },
      { crop_name: "Tomato", variety: "Abhinav", stage: "Flowering", sowing_date: "2026-09-10", area: 2.0 },
    ],
  },
  {
    index: 2,
    email: "demo.farmer02@example.test",
    full_name: "सुनीता जाधव (Demo)",
    phone: "+919000000102",
    preferred_language: "mr",
    village: "Niphad",
    taluka: "Niphad",
    district: "Nashik",
    state: "Maharashtra",
    pin_code: "422303",
    farm_name: "Jadhav Vineyard Demo Farm",
    farm_area: 5.0,
    irrigation_type: "Drip",
    soil_type: "Loamy",
    crops: [
      { crop_name: "Grapes", variety: "Thompson Seedless", stage: "Berry Development", sowing_date: "2026-04-05", area: 2.5 },
      { crop_name: "Onion", variety: "N-53", stage: "Bulb Formation", sowing_date: "2026-08-20", area: 2.0 },
    ],
  },
  {
    index: 3,
    email: "demo.farmer03@example.test",
    full_name: "प्रदीप कुलकर्णी (Demo)",
    phone: "+919000000103",
    preferred_language: "mr",
    village: "Sangola",
    taluka: "Sangola",
    district: "Solapur",
    state: "Maharashtra",
    pin_code: "413307",
    farm_name: "Kulkarni Orchard Demo Farm",
    farm_area: 7.0,
    irrigation_type: "Drip",
    soil_type: "Light Gravelly",
    crops: [
      { crop_name: "Pomegranate", variety: "Bhagwa", stage: "Fruiting", sowing_date: "2025-11-12", area: 4.0 },
      { crop_name: "Maize", variety: "Pioneer P3396", stage: "Vegetative", sowing_date: "2026-07-15", area: 2.0 },
    ],
  },
  {
    index: 4,
    email: "demo.farmer04@example.test",
    full_name: "मनीषा इंगळे (Demo)",
    phone: "+919000000104",
    preferred_language: "mr",
    village: "Achalpur",
    taluka: "Achalpur",
    district: "Amravati",
    state: "Maharashtra",
    pin_code: "444806",
    farm_name: "Ingle Vidarbha Demo Farm",
    farm_area: 8.0,
    irrigation_type: "Sprinkler",
    soil_type: "Deep Black",
    crops: [
      { crop_name: "Cotton", variety: "BG-II Rasi", stage: "Boll Formation", sowing_date: "2026-06-22", area: 4.5 },
      { crop_name: "Soybean", variety: "JS-335", stage: "Pod Filling", sowing_date: "2026-06-28", area: 3.0 },
    ],
  },
  {
    index: 5,
    email: "demo.farmer05@example.test",
    full_name: "विशाल सावंत (Demo)",
    phone: "+919000000105",
    preferred_language: "mr",
    village: "Karad",
    taluka: "Karad",
    district: "Satara",
    state: "Maharashtra",
    pin_code: "415110",
    farm_name: "Sawant Krishna Demo Farm",
    farm_area: 4.5,
    irrigation_type: "Furrow",
    soil_type: "Alluvial",
    crops: [
      { crop_name: "Turmeric", variety: "Salem", stage: "Rhizome Development", sowing_date: "2026-05-25", area: 2.0 },
      { crop_name: "Groundnut", variety: "TAG-24", stage: "Pegging", sowing_date: "2026-07-02", area: 2.0 },
    ],
  },
  {
    index: 6,
    email: "demo.farmer06@example.test",
    full_name: "रमेश पाटोळे (Demo)",
    phone: "+919000000106",
    preferred_language: "hi",
    village: "Tasgaon",
    taluka: "Tasgaon",
    district: "Sangli",
    state: "Maharashtra",
    pin_code: "416312",
    farm_name: "Patole Sangli Demo Farm",
    farm_area: 5.5,
    irrigation_type: "Drip",
    soil_type: "Medium Black",
    crops: [
      { crop_name: "Grapes", variety: "Sonaka", stage: "Flowering", sowing_date: "2026-04-18", area: 3.0 },
      { crop_name: "Chilli", variety: "Teja", stage: "Fruiting", sowing_date: "2026-07-20", area: 2.0 },
    ],
  },
  {
    index: 7,
    email: "demo.farmer07@example.test",
    full_name: "कविता गायकवाड (Demo)",
    phone: "+919000000107",
    preferred_language: "hi",
    village: "Rahuri",
    taluka: "Rahuri",
    district: "Ahmednagar",
    state: "Maharashtra",
    pin_code: "413705",
    farm_name: "Gaikwad Demo Farm",
    farm_area: 6.0,
    irrigation_type: "Drip",
    soil_type: "Clay Loam",
    crops: [
      { crop_name: "Onion", variety: "Bhima Super", stage: "Vegetative", sowing_date: "2026-09-01", area: 3.0 },
      { crop_name: "Wheat", variety: "HD-2189", stage: "Tillering", sowing_date: "2026-11-12", area: 2.5 },
    ],
  },
  {
    index: 8,
    email: "demo.farmer08@example.test",
    full_name: "अमित भोसले (Demo)",
    phone: "+919000000108",
    preferred_language: "en",
    village: "Shirol",
    taluka: "Shirol",
    district: "Kolhapur",
    state: "Maharashtra",
    pin_code: "416103",
    farm_name: "Bhosale Kolhapur Demo Farm",
    farm_area: 5.0,
    irrigation_type: "Canal",
    soil_type: "Deep Black",
    crops: [
      { crop_name: "Sugarcane", variety: "CoM 0265", stage: "Tillering", sowing_date: "2026-03-08", area: 3.0 },
      { crop_name: "Soybean", variety: "MACS-1188", stage: "Maturity", sowing_date: "2026-06-25", area: 1.5 },
    ],
  },
  {
    index: 9,
    email: "demo.farmer09@example.test",
    full_name: "स्नेहा चव्हाण (Demo)",
    phone: "+919000000109",
    preferred_language: "en",
    village: "Raver",
    taluka: "Raver",
    district: "Jalgaon",
    state: "Maharashtra",
    pin_code: "425508",
    farm_name: "Chavan Khandesh Demo Farm",
    farm_area: 7.5,
    irrigation_type: "Drip",
    soil_type: "Medium Black",
    crops: [
      { crop_name: "Cotton", variety: "Ajit 155", stage: "Flowering", sowing_date: "2026-06-18", area: 4.0 },
      { crop_name: "Maize", variety: "NK-6240", stage: "Cob Filling", sowing_date: "2026-07-08", area: 2.5 },
    ],
  },
  {
    index: 10,
    email: "demo.farmer10@example.test",
    full_name: "निखिल तायडे (Demo)",
    phone: "+919000000110",
    preferred_language: "mr",
    village: "Katol",
    taluka: "Katol",
    district: "Nagpur",
    state: "Maharashtra",
    pin_code: "441302",
    farm_name: "Tayde Nagpur Demo Farm",
    farm_area: 6.5,
    irrigation_type: "Sprinkler",
    soil_type: "Medium Black",
    crops: [
      { crop_name: "Tomato", variety: "Saaho", stage: "Vegetative", sowing_date: "2026-09-20", area: 2.5 },
      { crop_name: "Chilli", variety: "Sitara", stage: "Flowering", sowing_date: "2026-08-15", area: 2.5 },
    ],
  },
];

export const DISEASE_TOPICS = [
  { crop: "Cotton", disease: "Cotton Bacterial Blight", scientific: "Xanthomonas citri pv. malvacearum", category: "Bacterial", severity: "moderate", symptoms: "Water-soaked angular leaf spots bounded by veins turning dark brown to black.", prevention: "Use acid-delinted disease-free seed, crop rotation, and remove crop debris." },
  { crop: "Cotton", disease: "Cotton Wilt", scientific: "Fusarium oxysporum f. sp. vasinfectum", category: "Fungal", severity: "high", symptoms: "Yellowing and drooping of lower leaves with brown vascular discoloration inside the stem.", prevention: "Grow wilt-tolerant varieties and practice 3-year non-host crop rotation." },
  { crop: "Soybean", disease: "Soybean Rust", scientific: "Phakopsora pachyrhizi", category: "Fungal", severity: "high", symptoms: "Small tan to reddish-brown pustules on the underside of lower leaves leading to premature defoliation.", prevention: "Scout lower canopy weekly during humid weather and ensure good air circulation." },
  { crop: "Soybean", disease: "Soybean Yellow Mosaic", scientific: "Mungbean Yellow Mosaic Virus", category: "Viral", severity: "moderate", symptoms: "Bright yellow mottling and puckering on young leaves transmitted by whiteflies.", prevention: "Use tolerant varieties, remove infected plants early, and monitor whitefly population." },
  { crop: "Pomegranate", disease: "Pomegranate Bacterial Blight", scientific: "Xanthomonas axonopodis pv. punicae", category: "Bacterial", severity: "high", symptoms: "Oily dark water-soaked spots on leaves, stems, and fruits that crack under dry conditions.", prevention: "Prune and burn infected twigs, sanitize pruning tools, and maintain orchard hygiene." },
  { crop: "Pomegranate", disease: "Pomegranate Wilt", scientific: "Ceratocystis fimbriata", category: "Fungal", severity: "high", symptoms: "Sudden yellowing and wilting of branches or entire trees with dark staining in root wood.", prevention: "Avoid waterlogging, control shot-hole borer, and avoid root injury during tillage." },
  { crop: "Sugarcane", disease: "Sugarcane Red Rot", scientific: "Colletotrichum falcatum", category: "Fungal", severity: "high", symptoms: "Drying of upper leaves and reddish internal cane tissue interrupted by white transverse bands.", prevention: "Plant healthy disease-free setts, avoid ratoon of infected fields, and ensure drainage." },
  { crop: "Sugarcane", disease: "Sugarcane Smut", scientific: "Sporisorium scitamineum", category: "Fungal", severity: "moderate", symptoms: "Black whip-like spore structure emerging from the central shoot apex.", prevention: "Rogue out whip-affected clumps in sealed bags and use healthy seed setts." },
  { crop: "Onion", disease: "Onion Purple Blotch", scientific: "Alternaria porri", category: "Fungal", severity: "moderate", symptoms: "Small sunken whitish lesions that enlarge into purplish concentric rings on leaves.", prevention: "Maintain wide spacing, good drainage, and avoid overhead irrigation during evening hours." },
  { crop: "Tomato", disease: "Tomato Early Blight", scientific: "Alternaria solani", category: "Fungal", severity: "moderate", symptoms: "Dark brown spots with concentric target-board rings on older lower leaves.", prevention: "Mulch soil, remove heavily infected lower leaves, and avoid wetting foliage." },
  { crop: "Tomato", disease: "Tomato Late Blight", scientific: "Phytophthora infestans", category: "Oomycete", severity: "critical", symptoms: "Irregular water-soaked greenish-black lesions on leaves with white mold on underside in cool wet weather.", prevention: "Inspect fields daily after rain/fog, improve airflow, and consult an agronomist immediately." },
  { crop: "Chilli", disease: "Chilli Leaf Curl", scientific: "Chilli Leaf Curl Virus", category: "Viral", severity: "high", symptoms: "Upward curling, puckering, and stunting of young leaves with shortened internodes.", prevention: "Use insect-proof nursery nets, yellow/blue sticky traps, and rogue early infected plants." },
  { crop: "Groundnut", disease: "Groundnut Leaf Spot", scientific: "Cercospora arachidicola", category: "Fungal", severity: "moderate", symptoms: "Circular dark brown to black spots surrounded by a yellow halo on leaflets.", prevention: "Rotate with cereals and remove volunteer groundnut plants." },
  { crop: "Wheat", disease: "Wheat Rust", scientific: "Puccinia triticina", category: "Fungal", severity: "moderate", symptoms: "Orange-brown powdery pustules scattered on upper leaf blades.", prevention: "Grow rust-resistant wheat varieties and inspect crops regularly from tillering onward." },
  { crop: "General Crops", disease: "Common Nutrient Deficiency Indicators", scientific: "Abiotic Nitrogen/Iron/Magnesium Stress", category: "Nutrient", severity: "low", symptoms: "Uniform yellowing of older leaves (N), interveinal yellowing on young leaves (Fe), or older leaf margins (Mg).", prevention: "Conduct laboratory soil testing before applying balanced organic or mineral nutrition." },
] as const;

export const BLOG_TOPICS = [
  { slug: "cotton-crop-health-management", topic: "Cotton Crop Health Management" },
  { slug: "soybean-crop-disease-prevention", topic: "Soybean Crop Disease Prevention" },
  { slug: "pomegranate-orchard-management", topic: "Pomegranate Orchard Management" },
  { slug: "sugarcane-crop-health-guide", topic: "Sugarcane Crop Health Guide" },
  { slug: "onion-crop-disease-awareness", topic: "Onion Crop Disease Awareness" },
  { slug: "tomato-pest-and-blight-management", topic: "Tomato Pest and Blight Management" },
  { slug: "soil-health-and-soil-testing", topic: "Soil Health and Soil Testing" },
  { slug: "water-management-and-drip-irrigation", topic: "Water Management and Drip Irrigation" },
  { slug: "integrated-pest-management-basics", topic: "Integrated Pest Management Basics" },
  { slug: "how-ai-helps-monitor-crop-health", topic: "How AI Helps Farmers Monitor Crop Health" },
] as const;

export const ANNOUNCEMENT_TOPICS = [
  { slug: "cropdoctor-ai-platform-intro", title: "CropDoctor AI Platform Overview", cat: "platform_update", priority: "normal" as const },
  { slug: "leaf-scanning-guidance-update", title: "Clear Leaf Photo Tips for Better Screening", cat: "feature_highlight", priority: "normal" as const },
  { slug: "digital-farm-and-plot-records", title: "Organize Farm Plots and Crop Stages Digitally", cat: "platform_update", priority: "normal" as const },
  { slug: "weekly-crop-scouting-awareness", title: "Weekly Field Scouting Awareness", cat: "education", priority: "normal" as const },
  { slug: "soil-testing-before-fertilizer", title: "Soil Testing Awareness Before Nutrition Planning", cat: "education", priority: "high" as const },
  { slug: "seasonal-moisture-precautions", title: "Seasonal Moisture and Drainage Precautions", cat: "seasonal_awareness", priority: "high" as const },
  { slug: "integrated-pest-management-awareness", title: "Integrated Pest Management Awareness", cat: "education", priority: "normal" as const },
  { slug: "new-multilingual-advisories-available", title: "Multilingual Disease & Advisory Library", cat: "content_update", priority: "normal" as const },
  { slug: "farmer-friendly-scan-reports", title: "Simplified Farmer-Friendly Scan Reports", cat: "feature_highlight", priority: "high" as const },
  { slug: "digital-agriculture-recordkeeping", title: "Digital Agriculture Recordkeeping Benefits", cat: "education", priority: "low" as const },
] as const;

export function buildDemoDataset() {
  const farms: Array<Record<string, unknown>> = [];
  const plots: Array<Record<string, unknown>> = [];
  const crops: Array<Record<string, unknown>> = [];
  const scans: Array<Record<string, unknown>> = [];
  const diary: Array<Record<string, unknown>> = [];
  const expenses: Array<Record<string, unknown>> = [];
  const followUps: Array<Record<string, unknown>> = [];
  const diseases: Array<Record<string, unknown>> = [];
  const advisories: Array<Record<string, unknown>> = [];
  const blogs: Array<Record<string, unknown>> = [];
  const announcements: Array<Record<string, unknown>> = [];

  for (const d of DISEASE_TOPICS) {
    for (const lang of ["mr", "hi", "en"] as const) {
      const diseaseId = deterministicUuid(`disease:${d.disease}:${lang}`);
      const langPrefix = lang === "mr" ? "[मराठी] " : lang === "hi" ? "[हिंदी] " : "";
      diseases.push({
        id: diseaseId,
        crop_name: d.crop,
        disease_name: `${langPrefix}${d.disease}`,
        symptoms: `${d.symptoms} (Scientific: ${d.scientific})`,
        prevention: d.prevention,
        advisory: `Consult a local agricultural expert before applying chemical sprays. Follow official product labels.`,
        source_url: "https://farmer.refixer.in",
        reviewed_by: "CropDoctor AI Editorial Review",
        reviewed_at: "2026-12-30T10:00:00Z",
        language: lang,
        is_published: true,
      });

      advisories.push({
        id: deterministicUuid(`advisory:${d.disease}:${lang}`),
        disease_id: diseaseId,
        language: lang,
        title: `${langPrefix}${d.crop}: ${d.disease} Monitoring Advisory`,
        content: `Inspect ${d.crop} plots weekly. Observed signs to watch: ${d.symptoms} Preventive steps: ${d.prevention}`,
        safety_note: "General educational guidance only. Consult your local KVK or agronomist before chemical intervention.",
        region: "Maharashtra",
        review_status: "approved",
      });
    }
  }

  BLOG_TOPICS.forEach((b, idx) => {
    for (const lang of ["mr", "hi", "en"] as const) {
      const prefix = lang === "mr" ? "मराठी मार्गदर्शन: " : lang === "hi" ? "हिंदी मार्गदर्शन: " : "";
      blogs.push({
        id: deterministicUuid(`blog:${b.slug}:${lang}`),
        slug: b.slug,
        language: lang,
        title: `${prefix}${b.topic}`,
        summary: `Practical field checklist and preventive crop care guide for ${b.topic.toLowerCase()}.`,
        body: `Consistent field scouting helps farmers detect early stress in crops before spread.\n\n1. Inspect both upper and lower leaf surfaces in daylight.\n2. Keep irrigation and drainage balanced to avoid root and foliar stress.\n3. Record observations in your digital farm diary and verify with an agronomist when needed.`,
        cover_image: "/images/advisory-landscape-3d.webp",
        status: "published",
        published_at: new Date(Date.UTC(2026, 11, 20 + (idx % 10))).toISOString(),
        seo_title: `${b.topic} — CropDoctor AI`,
        meta_description: `Preventive field guide on ${b.topic.toLowerCase()} for farmers.`,
      });
    }
  });

  ANNOUNCEMENT_TOPICS.forEach((a, idx) => {
    for (const lang of ["mr", "hi", "en"] as const) {
      const prefix = lang === "mr" ? "सूचना: " : lang === "hi" ? "सूचना: " : "";
      announcements.push({
        id: deterministicUuid(`announcement:${a.slug}:${lang}`),
        slug: a.slug,
        title: `${prefix}${a.title}`,
        short_description: `Informational update about ${a.title.toLowerCase()} on CropDoctor AI.`,
        full_description: `CropDoctor AI provides informational tools for leaf screening, farm plot records, and multilingual educational resources. Always confirm field treatments with an agricultural specialist.`,
        category: a.cat,
        language: lang,
        priority: a.priority,
        status: "published",
        cta_text: lang === "mr" ? "अधिक पहा" : lang === "hi" ? "और देखें" : "Explore",
        cta_url: `/${lang}/features`,
        published_at: new Date(Date.UTC(2026, 11, 20 + (idx % 10))).toISOString(),
      });
    }
  });

  for (const f of DEMO_FARMERS) {
    const ownerId = deterministicUuid(`farmer:${f.email}`);
    const farmId = deterministicUuid(`farm:${f.email}:1`);
    farms.push({
      id: farmId,
      owner_id: ownerId,
      name: f.farm_name,
      village: f.village,
      district: f.district,
      state: f.state,
      approximate_location: `${f.taluka}, ${f.district}`,
      area: f.farm_area,
      area_unit: "acre",
    });

    f.crops.forEach((c, cIdx) => {
      const plotId = deterministicUuid(`plot:${f.email}:${cIdx + 1}`);
      const cropId = deterministicUuid(`crop:${f.email}:${cIdx + 1}`);
      const scanId = deterministicUuid(`scan:${f.email}:${cIdx + 1}`);
      plots.push({
        id: plotId,
        farm_id: farmId,
        owner_id: ownerId,
        name: `Plot ${cIdx + 1} — ${c.crop_name}`,
        area: c.area,
        area_unit: "acre",
        soil_type: f.soil_type,
        irrigation_type: f.irrigation_type,
      });

      crops.push({
        id: cropId,
        plot_id: plotId,
        owner_id: ownerId,
        crop_name: c.crop_name,
        variety: c.variety,
        sowing_date: c.sowing_date,
        current_stage: c.stage,
        status: "active",
      });

      const matchingDisease =
        DISEASE_TOPICS.find((d) => d.crop.toLowerCase() === c.crop_name.toLowerCase()) ??
        DISEASE_TOPICS[0];
      const diseaseId = deterministicUuid(`disease:${matchingDisease.disease}:${f.preferred_language}`);

      scans.push({
        id: scanId,
        owner_id: ownerId,
        farm_id: farmId,
        plot_id: plotId,
        crop_id: cropId,
        disease_id: diseaseId,
        client_record_id: deterministicUuid(`client-scan:${f.email}:${cIdx + 1}`),
        image_path: `${ownerId}/demo-leaf-${cIdx + 1}.jpg`,
        predicted_issue: cIdx === 0 ? matchingDisease.disease.replace(/\s+/g, "_") : "Healthy_Leaf",
        confidence: cIdx === 0 ? 0.84 : 0.91,
        model_version: "demo-seed-v1",
        is_low_confidence: false,
        review_status: "reviewed",
        farmer_notes: `Demo scouting observation for ${c.crop_name} (${c.stage}).`,
        inference_meta: {
          is_demo: true,
          provenance: "seeded_demo_data",
          structured_reports: {
            [f.preferred_language]: {
              language: f.preferred_language,
              localized_title: cIdx === 0 ? `${c.crop_name} — ${matchingDisease.disease}` : `${c.crop_name} — Healthy Foliage`,
              scientific_name: cIdx === 0 ? matchingDisease.scientific : null,
              category: cIdx === 0 ? matchingDisease.category : "Healthy",
              severity_level: cIdx === 0 ? matchingDisease.severity : "low",
              severity_reason: cIdx === 0 ? matchingDisease.symptoms : "No disease spots observed on sampled leaf.",
              affected_part: "Leaf",
              summary: cIdx === 0 ? matchingDisease.symptoms : "Leaf appears healthy. Continue routine field monitoring.",
              confidence_explanation: "Demonstration screening record for platform testing.",
              requires_expert_confirmation: cIdx === 0,
              problem_overview: matchingDisease.symptoms,
              symptoms: [matchingDisease.symptoms],
              possible_causes: [matchingDisease.category],
              crop_impact: ["Monitor spread across adjacent plants."],
              immediate_actions: [matchingDisease.prevention],
              organic_treatments: ["Maintain field sanitation and balanced irrigation."],
              chemical_guidance: {
                applicable: false,
                note: "Consult a local agronomist before any chemical application.",
                safety_precautions: ["Always wear protective gear and follow official product labels."],
                expert_consultation_advice: "Verify symptoms with your local Krishi Vigyan Kendra (KVK).",
              },
              next_action_plan: {
                immediate: [matchingDisease.prevention],
                next_3_days: ["Inspect neighboring plants in the same plot."],
                next_7_days: ["Capture a follow-up leaf scan to compare progress."],
                follow_up: "Re-scan after 7 days.",
              },
              safety_disclaimer: "Demonstration record only — consult an agricultural specialist for field decisions.",
            },
          },
        },
      });

      diary.push({
        id: deterministicUuid(`diary:${f.email}:${cIdx + 1}`),
        owner_id: ownerId,
        farm_id: farmId,
        plot_id: plotId,
        crop_id: cropId,
        activity_type: cIdx === 0 ? "irrigation" : "field_inspection",
        notes: `Demo diary record: ${c.crop_name} (${c.stage}) check completed.`,
        activity_date: "2026-12-28",
      });

      expenses.push({
        id: deterministicUuid(`expense:${f.email}:${cIdx + 1}`),
        owner_id: ownerId,
        farm_id: farmId,
        crop_id: cropId,
        category: cIdx === 0 ? "fertilizer" : "labor",
        amount: cIdx === 0 ? 1850 : 1200,
        currency: "INR",
        expense_date: "2026-12-27",
        notes: `Illustrative demo expense for ${c.crop_name}.`,
      });

      if (cIdx === 0) {
        followUps.push({
          id: deterministicUuid(`followup:${f.email}:1`),
          owner_id: ownerId,
          crop_id: cropId,
          scan_id: scanId,
          notes: `Demo follow-up inspection scheduled for ${c.crop_name}.`,
          observed_status: "monitoring",
        });
      }
    });
  }

  return {
    farmers: DEMO_FARMERS,
    farms,
    plots,
    crops,
    scans,
    diary,
    expenses,
    followUps,
    diseases,
    advisories,
    blogs,
    announcements,
  };
}

async function main() {
  const args = new Set(process.argv.slice(2));
  const isApply = args.has("--apply") && process.env.DEMO_SEED_CONFIRM === "true";
  const dataset = buildDemoDataset();

  console.log("CropDoctor AI — Demo Data Summary:");
  console.log(
    JSON.stringify(
      {
        mode: isApply ? "APPLY" : "DRY_RUN",
        farmers: dataset.farmers.length,
        farms: dataset.farms.length,
        plots: dataset.plots.length,
        crops: dataset.crops.length,
        scan_reports: dataset.scans.length,
        farm_diary: dataset.diary.length,
        expenses: dataset.expenses.length,
        follow_up_records: dataset.followUps.length,
        disease_knowledge_rows: dataset.diseases.length,
        advisory_content_rows: dataset.advisories.length,
        blog_posts_rows: dataset.blogs.length,
        announcements_rows: dataset.announcements.length,
      },
      null,
      2,
    ),
  );

  if (!isApply) {
    console.log("\nDry-run completed. No database writes were performed.");
    console.log("To apply in an authorized test/demo Supabase environment:");
    console.log("  DEMO_SEED_CONFIRM=true SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... DEMO_FARMER_PASSWORD=... npx tsx scripts/seed-demo-data.ts --apply");
    return;
  }

  const supabaseUrl = process.env.SUPABASE_URL?.trim();
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  const demoPassword = process.env.DEMO_FARMER_PASSWORD?.trim();
  if (!supabaseUrl || !serviceKey || !demoPassword) {
    throw new Error("SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, and DEMO_FARMER_PASSWORD are required for --apply.");
  }

  const modPath = path.resolve(
    path.dirname(fileURLToPath(import.meta.url)),
    "../services/api-node/node_modules/@supabase/supabase-js/dist/index.mjs",
  );
  const { createClient } = await import(modPath);
  const sb = createClient(supabaseUrl, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  // 1. Provision 10 demo farmer auth users via Supabase Admin API & upsert profiles
  for (const f of dataset.farmers) {
    const uid = deterministicUuid(`farmer:${f.email}`);
    const { data: existingUser } = await sb.auth.admin.getUserById(uid);
    if (!existingUser?.user) {
      const { error: createErr } = await sb.auth.admin.createUser({
        id: uid,
        email: f.email,
        password: demoPassword,
        email_confirm: true,
        user_metadata: { full_name: f.full_name, is_demo: true },
      });
      if (createErr) throw new Error(`Auth user creation failed for ${f.email}: ${createErr.message}`);
    }
    const { error: profErr } = await sb.from("profiles").upsert({
      id: uid,
      full_name: f.full_name,
      phone: f.phone,
      preferred_language: f.preferred_language,
      role: "farmer",
      district: f.district,
      state: f.state,
      is_active: true,
    });
    if (profErr) throw new Error(`Profile upsert failed for ${f.email}: ${profErr.message}`);
  }

  // 2. Upsert public knowledge & editorial tables
  const upserts: Array<[string, Array<Record<string, unknown>>, string]> = [
    ["disease_knowledge", dataset.diseases, "id"],
    ["advisory_content", dataset.advisories, "id"],
    ["blog_posts", dataset.blogs, "id"],
    ["announcements", dataset.announcements, "id"],
    ["farms", dataset.farms, "id"],
    ["plots", dataset.plots, "id"],
    ["crops", dataset.crops, "id"],
    ["scan_reports", dataset.scans, "id"],
    ["farm_diary", dataset.diary, "id"],
    ["expenses", dataset.expenses, "id"],
    ["follow_up_records", dataset.followUps, "id"],
  ];

  for (const [table, rows, onConflict] of upserts) {
    const { error } = await sb.from(table).upsert(rows, { onConflict });
    if (error) throw new Error(`Upsert failed on ${table}: ${error.message}`);
    console.log(`Upserted ${rows.length} rows into ${table}`);
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
