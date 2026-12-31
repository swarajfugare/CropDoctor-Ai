import { z } from "zod";

export const uuidSchema = z.string().uuid();

export const profileUpdateSchema = z
  .object({
    full_name: z.string().trim().min(1).max(160).optional(),
    phone: z.string().trim().max(30).nullable().optional(),
    preferred_language: z.enum(["en", "hi", "mr"]).optional(),
    district: z.string().trim().max(120).nullable().optional(),
    state: z.string().trim().max(120).nullable().optional(),
  })
  .strict();

export const farmCreateSchema = z
  .object({
    name: z.string().trim().min(1).max(160),
    village: z.string().trim().max(120).nullable().optional(),
    district: z.string().trim().max(120).nullable().optional(),
    state: z.string().trim().max(120).nullable().optional(),
    approximate_location: z.string().trim().max(240).nullable().optional(),
    area: z.number().nonnegative().nullable().optional(),
    area_unit: z.enum(["acre", "hectare", "guntha", "bigha", "sqft"]).default("acre"),
  })
  .strict();

export const farmUpdateSchema = farmCreateSchema.partial().strict();

export const isoDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Expected YYYY-MM-DD date")
  .refine((val) => {
    const [y, m, d] = val.split("-").map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d));
    return (
      dt.getUTCFullYear() === y &&
      dt.getUTCMonth() === m - 1 &&
      dt.getUTCDate() === d
    );
  }, "Invalid calendar date");

const areaUnitEnum = z.enum(["acre", "hectare", "guntha", "bigha", "sqft"]);
const cropStatusEnum = z.enum(["planned", "active", "harvested", "archived"]);
const observedStatusEnum = z.enum([
  "improving",
  "unchanged",
  "worsening",
  "resolved",
  "monitoring",
]);

export const plotCreateSchema = z
  .object({
    name: z.string().trim().min(1).max(120),
    area: z.number().nonnegative().nullable().optional(),
    area_unit: areaUnitEnum.default("acre"),
    soil_type: z.string().trim().max(100).nullable().optional(),
    irrigation_type: z.string().trim().max(100).nullable().optional(),
  })
  .strict();

export const plotUpdateSchema = plotCreateSchema.partial().strict();

export const cropCreateSchema = z
  .object({
    crop_name: z.string().trim().min(1).max(100),
    variety: z.string().trim().max(100).nullable().optional(),
    sowing_date: isoDateSchema.nullable().optional(),
    current_stage: z.string().trim().max(100).nullable().optional(),
    status: cropStatusEnum.default("active"),
  })
  .strict();

export const cropUpdateSchema = cropCreateSchema.partial().strict();

export const diaryCreateSchema = z
  .object({
    farm_id: uuidSchema,
    plot_id: uuidSchema.nullable().optional(),
    crop_id: uuidSchema.nullable().optional(),
    client_record_id: uuidSchema.nullable().optional(),
    activity_type: z.string().trim().min(1).max(80),
    notes: z.string().trim().max(1500).nullable().optional(),
    activity_date: isoDateSchema,
  })
  .strict();

export const diaryUpdateSchema = z
  .object({
    activity_type: z.string().trim().min(1).max(80).optional(),
    notes: z.string().trim().max(1500).nullable().optional(),
    activity_date: isoDateSchema.optional(),
  })
  .strict();

export const expenseCreateSchema = z
  .object({
    farm_id: uuidSchema,
    crop_id: uuidSchema.nullable().optional(),
    client_record_id: uuidSchema.nullable().optional(),
    category: z.string().trim().min(1).max(80),
    amount: z
      .number()
      .nonnegative()
      .refine((v) => Math.round(v * 100) === v * 100 || Math.abs(v * 100 - Math.round(v * 100)) < 1e-6, {
        message: "Amount supports at most 2 decimal places",
      }),
    currency: z.string().trim().length(3).default("INR"),
    expense_date: isoDateSchema,
    notes: z.string().trim().max(1000).nullable().optional(),
  })
  .strict();

export const expenseUpdateSchema = z
  .object({
    category: z.string().trim().min(1).max(80).optional(),
    amount: z
      .number()
      .nonnegative()
      .refine((v) => Math.abs(v * 100 - Math.round(v * 100)) < 1e-6, {
        message: "Amount supports at most 2 decimal places",
      })
      .optional(),
    expense_date: isoDateSchema.optional(),
    notes: z.string().trim().max(1000).nullable().optional(),
  })
  .strict();

export const followUpCreateSchema = z
  .object({
    crop_id: uuidSchema,
    scan_id: uuidSchema.nullable().optional(),
    client_record_id: uuidSchema.nullable().optional(),
    notes: z.string().trim().max(1000).nullable().optional(),
    observed_status: observedStatusEnum.default("monitoring"),
  })
  .strict();

export const followUpUpdateSchema = z
  .object({
    notes: z.string().trim().max(1000).nullable().optional(),
    observed_status: observedStatusEnum.optional(),
  })
  .strict();

export const feedbackTypeEnum = z.enum([
  "helpful",
  "inaccurate",
  "unclear",
  "poor_image",
  "other",
]);

export const scanAnalyzeFieldsSchema = z.object({
  farm_id: uuidSchema,
  plot_id: uuidSchema.nullable().optional(),
  crop_id: uuidSchema.nullable().optional(),
  client_record_id: uuidSchema.nullable().optional(),
  farmer_notes: z.string().trim().max(1500).nullable().optional(),
  language: z.enum(["en", "hi", "mr"]).default("en"),
});

export const scanFeedbackCreateSchema = z
  .object({
    feedback_type: feedbackTypeEnum,
    comment: z.string().trim().max(500).nullable().optional(),
  })
  .strict();

export const languageCodeEnum = z.enum(["en", "hi", "mr"]);

export const slugSchema = z
  .string()
  .trim()
  .min(1)
  .max(160)
  .regex(/^[a-z0-9-_]+$/i, "Invalid blog slug");

export const contactCategoryEnum = z.enum([
  "general",
  "technical",
  "feedback",
  "collaboration",
]);

export const contactStatusEnum = z.enum([
  "new",
  "in_progress",
  "resolved",
  "spam",
]);

export const contactSubmitSchema = z
  .object({
    name: z.string().trim().min(2).max(120),
    email: z
      .string()
      .trim()
      .min(5)
      .max(160)
      .regex(/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/, "Please provide a valid email address."),
    mobile_number: z.string().trim().max(24).optional().default(""),
    category: contactCategoryEnum.default("general"),
    subject: z.string().trim().min(2).max(160),
    message: z.string().trim().min(10).max(4000),
    language: languageCodeEnum.default("mr"),
    website: z.string().max(200).default(""),
  })
  .strict();

export const contactMessageUpdateSchema = z
  .object({
    status: contactStatusEnum.optional(),
    is_read: z.boolean().optional(),
    admin_notes: z.string().trim().max(2000).nullable().optional(),
  })
  .strict();

export const announcementCreateSchema = z
  .object({
    slug: slugSchema,
    title: z.string().trim().min(3).max(200),
    short_description: z.string().trim().min(5).max(500),
    full_description: z.string().trim().min(10).max(8000),
    category: z.string().trim().min(2).max(80).default("platform_update"),
    featured_image: z.string().trim().max(1000).nullable().optional(),
    language: languageCodeEnum.default("mr"),
    priority: z.enum(["low", "normal", "high", "urgent"]).default("normal"),
    status: z.enum(["draft", "published", "archived"]).default("draft"),
    cta_text: z.string().trim().max(100).nullable().optional(),
    cta_url: z.string().trim().max(500).nullable().optional(),
    start_date: z.string().datetime().nullable().optional(),
    end_date: z.string().datetime().nullable().optional(),
  })
  .strict();

export const announcementUpdateSchema = announcementCreateSchema.partial().strict();

export const reviewActionEnum = z.enum([
  "confirm_prediction",
  "correct_classification",
  "mark_inconclusive",
  "flag_poor_quality",
  "request_rescan",
]);

export const scanReviewSchema = z
  .object({
    action: reviewActionEnum,
    reviewed_classification: z.string().max(200).nullable().optional(),
    reviewer_notes: z.string().max(2000).nullable().optional(),
    expected_review_status: z.string().max(40).nullable().optional(),
  })
  .strict();

export const diseaseCreateSchema = z
  .object({
    crop_name: z.string().trim().min(1).max(120),
    disease_name: z.string().trim().min(1).max(160),
    symptoms: z.string().trim().min(1).max(4000),
    prevention: z.string().max(4000).nullable().optional(),
    advisory: z.string().max(4000).nullable().optional(),
    source_url: z.string().max(500).nullable().optional(),
    reviewed_by: z.string().max(160).nullable().optional(),
    language: languageCodeEnum.default("en"),
    is_published: z.boolean().default(false),
  })
  .strict();

export const diseaseUpdateSchema = diseaseCreateSchema.partial().strict();

export const advisoryStatusEnum = z.enum(["draft", "under_review", "approved", "archived"]);

export const advisoryCreateSchema = z
  .object({
    disease_id: uuidSchema,
    language: languageCodeEnum.default("en"),
    title: z.string().trim().min(1).max(200),
    content: z.string().trim().min(1).max(6000),
    safety_note: z.string().max(2000).nullable().optional(),
    region: z.string().max(120).nullable().optional(),
    review_status: advisoryStatusEnum.default("draft"),
  })
  .strict();

export const advisoryUpdateSchema = advisoryCreateSchema.partial().strict();

export const blogStatusEnum = z.enum(["draft", "published", "archived"]);

export const blogCreateSchema = z
  .object({
    slug: z.string().trim().min(2).max(160),
    language: languageCodeEnum.default("en"),
    title: z.string().trim().min(1).max(200),
    summary: z.string().max(600).nullable().optional(),
    body: z.string().trim().min(1).max(30000),
    cover_image: z.string().max(500).nullable().optional(),
    status: blogStatusEnum.default("draft"),
    seo_title: z.string().max(160).nullable().optional(),
    meta_description: z.string().max(320).nullable().optional(),
  })
  .strict();

export const blogUpdateSchema = blogCreateSchema.partial().strict();

export const adminFarmerUpdateSchema = z
  .object({
    full_name: z.string().trim().min(1).max(160).optional(),
    phone: z.string().trim().max(30).nullable().optional(),
    preferred_language: languageCodeEnum.optional(),
    district: z.string().trim().max(120).nullable().optional(),
    state: z.string().trim().max(120).nullable().optional(),
    is_active: z.boolean().optional(),
  })
  .strict();

export const adminSelfUpdateSchema = z
  .object({
    full_name: z.string().trim().min(1).max(160).optional(),
    phone: z.string().trim().max(30).nullable().optional(),
    preferred_language: languageCodeEnum.optional(),
    district: z.string().trim().max(120).nullable().optional(),
    state: z.string().trim().max(120).nullable().optional(),
  })
  .strict();

export type ProfileUpdateInput = z.infer<typeof profileUpdateSchema>;
export type FarmCreateInput = z.infer<typeof farmCreateSchema>;
export type FarmUpdateInput = z.infer<typeof farmUpdateSchema>;
export type PlotCreateInput = z.infer<typeof plotCreateSchema>;
export type PlotUpdateInput = z.infer<typeof plotUpdateSchema>;
export type CropCreateInput = z.infer<typeof cropCreateSchema>;
export type CropUpdateInput = z.infer<typeof cropUpdateSchema>;
export type DiaryCreateInput = z.infer<typeof diaryCreateSchema>;
export type DiaryUpdateInput = z.infer<typeof diaryUpdateSchema>;
export type ExpenseCreateInput = z.infer<typeof expenseCreateSchema>;
export type ExpenseUpdateInput = z.infer<typeof expenseUpdateSchema>;
export type FollowUpCreateInput = z.infer<typeof followUpCreateSchema>;
export type FollowUpUpdateInput = z.infer<typeof followUpUpdateSchema>;
export type ScanAnalyzeFieldsInput = z.infer<typeof scanAnalyzeFieldsSchema>;
export type ScanFeedbackCreateInput = z.infer<typeof scanFeedbackCreateSchema>;
export type ContactSubmitInput = z.infer<typeof contactSubmitSchema>;
export type ContactMessageUpdateInput = z.infer<typeof contactMessageUpdateSchema>;
export type AnnouncementCreateInput = z.infer<typeof announcementCreateSchema>;
export type AnnouncementUpdateInput = z.infer<typeof announcementUpdateSchema>;
export type ScanReviewInput = z.infer<typeof scanReviewSchema>;
export type DiseaseCreateInput = z.infer<typeof diseaseCreateSchema>;
export type DiseaseUpdateInput = z.infer<typeof diseaseUpdateSchema>;
export type AdminFarmerUpdateInput = z.infer<typeof adminFarmerUpdateSchema>;
export type AdminSelfUpdateInput = z.infer<typeof adminSelfUpdateSchema>;
export type AdvisoryCreateInput = z.infer<typeof advisoryCreateSchema>;
export type AdvisoryUpdateInput = z.infer<typeof advisoryUpdateSchema>;
export type BlogCreateInput = z.infer<typeof blogCreateSchema>;
export type BlogUpdateInput = z.infer<typeof blogUpdateSchema>;
