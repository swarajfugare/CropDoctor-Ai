import { describe, expect, it } from "vitest";
import { buildApp } from "../src/app.js";
import { loadConfig } from "../src/config/env.js";
import {
  PublicBlogItem,
  PublicDiseaseItem,
  PublicRepository,
  SupabasePublicRepository,
} from "../src/repositories/publicRepo.js";
import { AdvisoryItemResult, AdvisoryRepository } from "../src/repositories/reportsAdvisoryRepo.js";
import { ContactNotificationInput, EmailService, SmtpEmailService } from "../src/services/emailService.js";
import { ServiceUnavailableError } from "../src/utils/errors.js";

const JWT_SECRET = "test-secret-key-at-least-32-chars-long";

class MemPublicRepo implements PublicRepository {
  diseases: Array<PublicDiseaseItem & { is_published: boolean; admin_notes?: string }> = [];
  blogs: Array<PublicBlogItem & { status: "draft" | "published" | "archived" }> = [];

  async listPublishedDiseases(filters: {
    language: "en" | "hi" | "mr";
    crop_name?: string;
    q?: string;
    limit: number;
    offset: number;
  }) {
    const matched = this.diseases
      .filter((d) => {
        if (!d.is_published || d.language !== filters.language) return false;
        if (
          filters.crop_name?.trim() &&
          !d.crop_name.toLowerCase().includes(filters.crop_name.trim().toLowerCase())
        ) {
          return false;
        }
        if (filters.q?.trim()) {
          const term = filters.q.trim().toLowerCase();
          if (
            !d.crop_name.toLowerCase().includes(term) &&
            !d.disease_name.toLowerCase().includes(term) &&
            !d.symptoms.toLowerCase().includes(term)
          ) {
            return false;
          }
        }
        return true;
      })
      .map((d) => {
        const copy = { ...d };
        delete (copy as { is_published?: boolean }).is_published;
        delete (copy as { admin_notes?: string }).admin_notes;
        return copy as PublicDiseaseItem;
      });

    return {
      total: matched.length,
      limit: filters.limit,
      offset: filters.offset,
      items: matched.slice(filters.offset, filters.offset + filters.limit),
    };
  }

  async getPublishedDiseaseById(diseaseId: string): Promise<PublicDiseaseItem | null> {
    const d = this.diseases.find((item) => item.id === diseaseId && item.is_published);
    if (!d) return null;
    const copy = { ...d };
    delete (copy as { is_published?: boolean }).is_published;
    delete (copy as { admin_notes?: string }).admin_notes;
    return copy;
  }

  async listPublishedBlogs(filters: {
    language: "en" | "hi" | "mr";
    q?: string;
    limit: number;
    offset: number;
  }) {
    const matched = this.blogs
      .filter((b) => {
        if (b.status !== "published" || b.language !== filters.language) return false;
        if (filters.q?.trim()) {
          const term = filters.q.trim().toLowerCase();
          if (
            !b.title.toLowerCase().includes(term) &&
            !(b.summary ?? "").toLowerCase().includes(term)
          ) {
            return false;
          }
        }
        return true;
      })
      .map((b) => {
        const copy = { ...b };
        delete (copy as { status?: string }).status;
        return copy as PublicBlogItem;
      });

    return {
      total: matched.length,
      limit: filters.limit,
      offset: filters.offset,
      items: matched.slice(filters.offset, filters.offset + filters.limit),
    };
  }

  async getPublishedBlogBySlug(
    slug: string,
    language: "en" | "hi" | "mr",
  ): Promise<PublicBlogItem | null> {
    const b = this.blogs.find(
      (item) =>
        item.slug === slug.trim().toLowerCase() &&
        item.language === language &&
        item.status === "published",
    );
    if (!b) return null;
    const copy = { ...b };
    delete (copy as { status?: string }).status;
    return copy;
  }
}

class MemAdvisoryRepo implements AdvisoryRepository {
  rows: Array<AdvisoryItemResult & { is_published: boolean }> = [];
  async listApproved(filters: { language: string }) {
    return this.rows
      .filter((r) => r.review_status === "approved" && r.is_published && r.language === filters.language)
      .map((r) => {
        const copy = { ...r };
        delete (copy as { is_published?: boolean }).is_published;
        return copy as AdvisoryItemResult;
      });
  }
  async getApprovedById(id: string) {
    const r = this.rows.find((x) => x.id === id && x.review_status === "approved" && x.is_published);
    if (!r) return null;
    const copy = { ...r };
    delete (copy as { is_published?: boolean }).is_published;
    return copy as AdvisoryItemResult;
  }
}

class MockEmailService implements EmailService {
  sent: ContactNotificationInput[] = [];
  shouldFail = false;
  isConfigured = true;
  async sendContactNotification(input: ContactNotificationInput) {
    if (!this.isConfigured) {
      throw new ServiceUnavailableError(
        "EMAIL_NOT_CONFIGURED",
        "Email delivery service is not currently configured.",
      );
    }
    if (this.shouldFail) {
      throw new ServiceUnavailableError(
        "EMAIL_DELIVERY_FAILED",
        "Unable to deliver your message right now. Please try again later.",
      );
    }
    this.sent.push(input);
  }
}

describe("Phase 7.11 Public Website API Migration", () => {
  it("enforces published disease visibility, language/crop filtering, UUID validation, and hides admin notes", async () => {
    const publicRepo = new MemPublicRepo();
    const pubMrId = crypto.randomUUID();
    const pubEnId = crypto.randomUUID();
    const unpubId = crypto.randomUUID();
    const now = "2026-06-01T00:00:00.000Z";

    publicRepo.diseases.push(
      {
        id: pubMrId,
        crop_name: "टोमॅटो",
        disease_name: "करपा",
        symptoms: "पानांवर डाग",
        prevention: "स्वच्छता",
        advisory: "तज्ञांचा सल्ला घ्या",
        source_url: null,
        reviewed_by: "Agronomist",
        reviewed_at: now,
        language: "mr",
        updated_at: now,
        is_published: true,
        admin_notes: "SECRET_ADMIN_NOTE",
      },
      {
        id: pubEnId,
        crop_name: "Tomato",
        disease_name: "Early Blight",
        symptoms: "Target spots",
        prevention: "Rotation",
        advisory: "Monitor closely",
        source_url: "https://example.org",
        reviewed_by: "Agronomist",
        reviewed_at: now,
        language: "en",
        updated_at: now,
        is_published: true,
      },
      {
        id: unpubId,
        crop_name: "Tomato",
        disease_name: "Draft Disease",
        symptoms: "Hidden",
        prevention: null,
        advisory: null,
        source_url: null,
        reviewed_by: null,
        reviewed_at: null,
        language: "mr",
        updated_at: now,
        is_published: false,
      },
    );

    const app = await buildApp({
      config: loadConfig({ NODE_ENV: "test", SUPABASE_JWT_SECRET: JWT_SECRET }),
      publicRepo,
      advisoryRepo: new MemAdvisoryRepo(),
      emailService: new MockEmailService(),
    });

    const mrList = await app.inject({ method: "GET", url: "/api/v1/public/diseases?language=mr" });
    expect(mrList.statusCode).toBe(200);
    expect(mrList.json().total).toBe(1);
    expect(mrList.json().items[0].id).toBe(pubMrId);
    expect(JSON.stringify(mrList.json())).not.toContain("SECRET_ADMIN_NOTE");

    const enCrop = await app.inject({ method: "GET", url: "/api/v1/public/diseases?language=en&crop_name=tomato" });
    expect(enCrop.statusCode).toBe(200);
    expect(enCrop.json().items[0].id).toBe(pubEnId);

    expect((await app.inject({ method: "GET", url: `/api/v1/public/diseases/${pubMrId}` })).statusCode).toBe(200);
    expect((await app.inject({ method: "GET", url: `/api/v1/public/diseases/${unpubId}` })).statusCode).toBe(404);
    expect((await app.inject({ method: "GET", url: `/api/v1/public/diseases/${crypto.randomUUID()}` })).statusCode).toBe(404);
    expect((await app.inject({ method: "GET", url: "/api/v1/public/diseases/not-a-uuid" })).statusCode).toBe(422);
  });

  it("enforces published blog visibility (hiding draft/archived), slug/language lookup, and pagination", async () => {
    const publicRepo = new MemPublicRepo();
    const now = "2026-06-01T00:00:00.000Z";
    publicRepo.blogs.push(
      {
        id: crypto.randomUUID(),
        slug: "kharif-guide-1",
        language: "mr",
        title: "खरीप मार्गदर्शन १",
        summary: "सारांश १",
        body: "संपूर्ण माहिती",
        cover_image: null,
        published_at: now,
        seo_title: "SEO 1",
        meta_description: "Meta 1",
        updated_at: now,
        status: "published",
      },
      {
        id: crypto.randomUUID(),
        slug: "kharif-guide-2",
        language: "mr",
        title: "खरीप मार्गदर्शन २",
        summary: "सारांश २",
        body: "संपूर्ण माहिती २",
        cover_image: "https://example.org/cover.jpg",
        published_at: now,
        seo_title: "SEO 2",
        meta_description: "Meta 2",
        updated_at: now,
        status: "published",
      },
      {
        id: crypto.randomUUID(),
        slug: "draft-post",
        language: "mr",
        title: "Draft",
        summary: null,
        body: "Hidden",
        cover_image: null,
        published_at: null,
        seo_title: null,
        meta_description: null,
        updated_at: now,
        status: "draft",
      },
      {
        id: crypto.randomUUID(),
        slug: "archived-post",
        language: "mr",
        title: "Archived",
        summary: null,
        body: "Hidden",
        cover_image: null,
        published_at: null,
        seo_title: null,
        meta_description: null,
        updated_at: now,
        status: "archived",
      },
    );

    const app = await buildApp({
      config: loadConfig({ NODE_ENV: "test", SUPABASE_JWT_SECRET: JWT_SECRET }),
      publicRepo,
      advisoryRepo: new MemAdvisoryRepo(),
      emailService: new MockEmailService(),
    });

    const page1 = await app.inject({ method: "GET", url: "/api/v1/public/blogs?language=mr&limit=1&offset=0" });
    expect(page1.statusCode).toBe(200);
    expect(page1.json().total).toBe(2);
    expect(page1.json().items).toHaveLength(1);

    const page2 = await app.inject({ method: "GET", url: "/api/v1/public/blogs?language=mr&limit=1&offset=1" });
    expect(page2.statusCode).toBe(200);
    expect(page2.json().items[0].slug).toBe("kharif-guide-2");

    expect((await app.inject({ method: "GET", url: "/api/v1/public/blogs/kharif-guide-1?language=mr" })).statusCode).toBe(200);
    expect((await app.inject({ method: "GET", url: "/api/v1/public/blogs/draft-post?language=mr" })).statusCode).toBe(404);
    expect((await app.inject({ method: "GET", url: "/api/v1/public/blogs/archived-post?language=mr" })).statusCode).toBe(404);
    expect((await app.inject({ method: "GET", url: "/api/v1/public/blogs/missing-slug?language=mr" })).statusCode).toBe(404);
  });

  it("validates public contact form, honeypot, rate limits, and SMTP unavailability without credential leakage", async () => {
    const emailService = new MockEmailService();
    const cfg = loadConfig({
      NODE_ENV: "test",
      SUPABASE_JWT_SECRET: JWT_SECRET,
      CONTACT_RATE_LIMIT_MAX: "5",
      CONTACT_RATE_LIMIT_WINDOW_MS: "900000",
    });
    const app = await buildApp({
      config: cfg,
      publicRepo: new MemPublicRepo(),
      advisoryRepo: new MemAdvisoryRepo(),
      emailService,
    });

    // Missing required fields -> 422
    expect((await app.inject({ method: "POST", url: "/api/v1/public/contact", payload: { name: "A" } })).statusCode).toBe(422);

    // Invalid email -> 422
    expect(
      (
        await app.inject({
          method: "POST",
          url: "/api/v1/public/contact",
          payload: { name: "Farmer", email: "not-an-email", subject: "Help", message: "Need help with tomato crop" },
        })
      ).statusCode,
    ).toBe(422);

    // Oversized message (>4000 chars) -> 422
    expect(
      (
        await app.inject({
          method: "POST",
          url: "/api/v1/public/contact",
          payload: { name: "Farmer", email: "farmer@example.com", subject: "Help", message: "x".repeat(4001) },
        })
      ).statusCode,
    ).toBe(422);

    // Honeypot non-empty -> 422
    expect(
      (
        await app.inject({
          method: "POST",
          url: "/api/v1/public/contact",
          payload: {
            name: "Bot",
            email: "bot@example.com",
            subject: "Spam",
            message: "This is a spam message",
            website: "https://spam.example",
          },
        })
      ).statusCode,
    ).toBe(422);

    // Unconfigured SMTP -> 503 with no secret leakage
    const unconfiguredApp = await buildApp({
      config: loadConfig({ NODE_ENV: "test", SUPABASE_JWT_SECRET: JWT_SECRET, SMTP_PASSWORD: "SUPER_SECRET_SMTP_PASS" }),
      publicRepo: new MemPublicRepo(),
      advisoryRepo: new MemAdvisoryRepo(),
      emailService: new SmtpEmailService(
        loadConfig({ NODE_ENV: "test", SUPABASE_JWT_SECRET: JWT_SECRET, SMTP_PASSWORD: "SUPER_SECRET_SMTP_PASS" }),
      ),
    });
    const unconfRes = await unconfiguredApp.inject({
      method: "POST",
      url: "/api/v1/public/contact",
      payload: { name: "Farmer", email: "farmer@example.com", subject: "Help", message: "Need help with tomato crop" },
    });
    expect(unconfRes.statusCode).toBe(201);
    expect(unconfRes.json().status).toBe("saved");
    expect(unconfRes.json().email_accepted).toBe(false);
    expect(JSON.stringify(unconfRes.json())).not.toContain("SUPER_SECRET_SMTP_PASS");

    // 5 valid submissions succeed (201), 6th hits rate limit (429)
    for (let i = 0; i < 5; i++) {
      const ok = await app.inject({
        method: "POST",
        url: "/api/v1/public/contact",
        payload: {
          name: "Farmer",
          email: "farmer@example.com",
          subject: `Inquiry ${i + 1}`,
          message: "Need help with tomato leaf spots",
          language: "mr",
        },
      });
      expect(ok.statusCode).toBe(201);
      expect(ok.json().status).toBe("saved");
      expect(ok.json().email_accepted).toBe(true);
    }
    expect(emailService.sent).toHaveLength(5);

    const rateLimited = await app.inject({
      method: "POST",
      url: "/api/v1/public/contact",
      headers: { "x-forwarded-for": "203.0.113.99" }, // spoofed header must not bypass limit
      payload: {
        name: "Farmer",
        email: "farmer@example.com",
        subject: "Inquiry 6",
        message: "Need help with tomato leaf spots",
      },
    });
    expect(rateLimited.statusCode).toBe(429);
    expect(rateLimited.json().error.code).toBe("RATE_LIMITED");
  });

  it("validates empty name, short subject, short message, and handles SMTP auth/timeout/rejected-recipient failures safely", async () => {
    const smtpCfg = loadConfig({
      NODE_ENV: "test",
      SUPABASE_JWT_SECRET: JWT_SECRET,
      SMTP_HOST: "smtp.internal.example",
      SMTP_PORT: "587",
      SMTP_USERNAME: "mailer@example.com",
      SMTP_PASSWORD: "TOP_SECRET_SMTP_PASSWORD",
      SMTP_FROM_EMAIL: "noreply@example.com",
      CONTACT_ADMIN_EMAIL: "admin@example.com",
    });

    // Validation edge cases: empty name, 1-char subject, <10-char message
    const valApp = await buildApp({
      config: smtpCfg,
      publicRepo: new MemPublicRepo(),
      advisoryRepo: new MemAdvisoryRepo(),
      emailService: new MockEmailService(),
    });
    expect((await valApp.inject({ method: "POST", url: "/api/v1/public/contact", payload: { name: "  ", email: "f@example.com", subject: "Help", message: "Valid message body" } })).statusCode).toBe(422);
    expect((await valApp.inject({ method: "POST", url: "/api/v1/public/contact", payload: { name: "Farmer", email: "f@example.com", subject: "A", message: "Valid message body" } })).statusCode).toBe(422);
    expect((await valApp.inject({ method: "POST", url: "/api/v1/public/contact", payload: { name: "Farmer", email: "f@example.com", subject: "Help", message: "Too short" } })).statusCode).toBe(422);

    // SMTP connection timeout -> 503 without leaking host/secrets
    const timeoutApp = await buildApp({
      config: smtpCfg,
      publicRepo: new MemPublicRepo(),
      advisoryRepo: new MemAdvisoryRepo(),
      emailService: new SmtpEmailService(smtpCfg, () => ({
        async sendMail() {
          throw new Error("ETIMEDOUT connecting to smtp.internal.example:587");
        },
      })),
    });
    const rTimeout = await timeoutApp.inject({
      method: "POST",
      url: "/api/v1/public/contact",
      payload: { name: "Farmer", email: "f@example.com", subject: "Help", message: "Need help with tomato leaf spots" },
    });
    expect(rTimeout.statusCode).toBe(201);
    expect(rTimeout.json().email_accepted).toBe(false);
    expect(JSON.stringify(rTimeout.json())).not.toContain("smtp.internal.example");

    // SMTP authentication failure -> DB still saves (201) with email_accepted=false and no password leak
    const authFailApp = await buildApp({
      config: smtpCfg,
      publicRepo: new MemPublicRepo(),
      advisoryRepo: new MemAdvisoryRepo(),
      emailService: new SmtpEmailService(smtpCfg, () => ({
        async sendMail() {
          throw new Error("535 Authentication failed for TOP_SECRET_SMTP_PASSWORD");
        },
      })),
    });
    const rAuth = await authFailApp.inject({
      method: "POST",
      url: "/api/v1/public/contact",
      payload: { name: "Farmer", email: "f@example.com", subject: "Help", message: "Need help with tomato leaf spots" },
    });
    expect(rAuth.statusCode).toBe(201);
    expect(rAuth.json().email_accepted).toBe(false);
    expect(JSON.stringify(rAuth.json())).not.toContain("TOP_SECRET_SMTP_PASSWORD");

    // SMTP rejected recipient -> DB saves (201) with email_accepted=false
    const rejectedApp = await buildApp({
      config: smtpCfg,
      publicRepo: new MemPublicRepo(),
      advisoryRepo: new MemAdvisoryRepo(),
      emailService: new SmtpEmailService(smtpCfg, () => ({
        async sendMail() {
          return { accepted: [], rejected: ["admin@example.com"] };
        },
      })),
    });
    const rRej = await rejectedApp.inject({
      method: "POST",
      url: "/api/v1/public/contact",
      payload: { name: "Farmer", email: "f@example.com", subject: "Help", message: "Need help with tomato leaf spots" },
    });
    expect(rRej.statusCode).toBe(201);
    expect(rRej.json().email_accepted).toBe(false);

    // Public repo requires SUPABASE_ANON_KEY and never falls back to SUPABASE_SERVICE_ROLE_KEY
    const noAnonCfg = loadConfig({
      NODE_ENV: "test",
      SUPABASE_URL: "https://example.supabase.co",
      SUPABASE_SERVICE_ROLE_KEY: "service-role-should-not-be-used",
    });
    await expect(new SupabasePublicRepository(noAnonCfg).getPublishedDiseaseById(crypto.randomUUID())).rejects.toThrow(
      "Supabase client configuration is missing.",
    );
  });
});
