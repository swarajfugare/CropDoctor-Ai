import { describe, expect, it } from "vitest";
import { buildDemoDataset } from "../../../scripts/seed-demo-data.js";
import { buildApp } from "../src/app.js";
import { loadConfig } from "../src/config/env.js";
import { AdminRepository } from "../src/repositories/adminRepo.js";
import { ProfileRecord, ProfileRepository } from "../src/repositories/profileRepo.js";
import { PublicRepository } from "../src/repositories/publicRepo.js";
import { AppError, UnauthorizedError } from "../src/utils/errors.js";

const ADMIN_ID = "11111111-1111-4111-8111-111111111111";
const FARMER_ID = "22222222-2222-4222-8222-222222222222";

describe("Contact Form Persistence, Admin Triage & Demo Dataset Idempotency", () => {
  it("saves public contact submissions, blocks duplicates, and allows Super Admin management", async () => {
    const contactStore = new Map<string, Record<string, unknown>>();
    const dedupeSeen = new Set<string>();

    const mockPublicRepo: PublicRepository = {
      listPublishedDiseases: async () => ({ total: 0, limit: 20, offset: 0, items: [] }),
      getPublishedDiseaseById: async () => null,
      listPublishedBlogs: async () => ({ total: 0, limit: 12, offset: 0, items: [] }),
      getPublishedBlogBySlug: async () => null,
      listPublishedAnnouncements: async () => ({
        total: 1,
        limit: 10,
        offset: 0,
        items: [
          {
            id: "ann-1",
            slug: "platform-intro",
            title: "CropDoctor AI",
            short_description: "Informational update",
            full_description: "Full description",
            category: "platform_update",
            featured_image: null,
            language: "mr",
            priority: "normal",
            cta_text: "Explore",
            cta_url: "/mr/features",
            start_date: null,
            end_date: null,
            published_at: "2026-12-31T10:00:00Z",
            created_at: "2026-12-31T10:00:00Z",
          },
        ],
      }),
      createContactMessage: async (input) => {
        const key = `${input.email.toLowerCase()}|${input.subject.toLowerCase()}|${input.message.toLowerCase()}`;
        if (dedupeSeen.has(key)) {
          throw new AppError(409, "DUPLICATE_CONTACT_SUBMISSION", "Duplicate submission");
        }
        dedupeSeen.add(key);
        const id = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
        const now = new Date().toISOString();
        contactStore.set(id, {
          id,
          ...input,
          mobile_number: input.mobile_number || null,
          status: "new",
          is_read: false,
          admin_notes: null,
          email_notification_status: "pending",
          created_at: now,
          updated_at: now,
        });
        return { id, created_at: now };
      },
    };

    const mockProfileRepo: ProfileRepository = {
      getById: async (userId: string): Promise<ProfileRecord | null> => ({
        id: userId,
        full_name: userId === ADMIN_ID ? "Admin" : "Farmer",
        phone: null,
        preferred_language: "mr",
        role: userId === ADMIN_ID ? "super_admin" : "farmer",
        district: "Pune",
        state: "Maharashtra",
        is_active: true,
        created_at: "2026-12-31T00:00:00Z",
        updated_at: "2026-12-31T00:00:00Z",
      }),
      upsertProfile: async () => {
        throw new Error("unused");
      },
    };

    const mockAdminRepo = {
      listContactMessages: async () => ({
        total: contactStore.size,
        limit: 25,
        offset: 0,
        items: [...contactStore.values()],
      }),
      getContactMessageDetail: async (_t: string, id: string) => contactStore.get(id) ?? null,
      updateContactMessage: async (
        _t: string,
        id: string,
        _aid: string,
        payload: Record<string, unknown>,
      ) => {
        const existing = contactStore.get(id);
        if (!existing) return null;
        const updated = { ...existing, ...payload };
        contactStore.set(id, updated);
        return updated;
      },
      deleteContactMessage: async (_t: string, id: string) => {
        contactStore.delete(id);
      },
    } as unknown as AdminRepository;

    const app = await buildApp({
      config: loadConfig({
        NODE_ENV: "test",
        SUPABASE_URL: "https://example.supabase.co",
        SUPABASE_ANON_KEY: "anon",
        SUPABASE_JWT_SECRET: "test-secret-key-at-least-32-chars-long",
      }),
      jwtVerifier: async (token: string) => {
        if (token === "admin-token") {
          return { userId: ADMIN_ID, email: "admin@example.test", role: "authenticated", accessToken: token };
        }
        if (token === "farmer-token") {
          return { userId: FARMER_ID, email: "farmer@example.test", role: "authenticated", accessToken: token };
        }
        throw new UnauthorizedError("Unauthorized");
      },
      publicRepo: mockPublicRepo,
      profileRepo: mockProfileRepo,
      adminRepo: mockAdminRepo,
      emailService: {
        sendContactNotification: async () => {
          throw new Error("SMTP disabled in test");
        },
      },
    });

    // 1. Submit valid contact message (persists even if SMTP throws!)
    const submitRes = await app.inject({
      method: "POST",
      url: "/api/v1/public/contact",
      payload: {
        name: "Ramesh Patil",
        email: "ramesh@example.test",
        mobile_number: "+919000000199",
        category: "technical",
        subject: "App guidance question",
        message: "Please share how to view my saved crop scan history.",
        language: "mr",
      },
    });
    expect(submitRes.statusCode).toBe(201);
    expect(submitRes.json().status).toBe("saved");
    const msgId = submitRes.json().id as string;
    expect(msgId).toBe("cccccccc-cccc-4ccc-8ccc-cccccccccccc");

    // 2. Duplicate submit protection
    const dupRes = await app.inject({
      method: "POST",
      url: "/api/v1/public/contact",
      payload: {
        name: "Ramesh Patil",
        email: "ramesh@example.test",
        mobile_number: "+919000000199",
        category: "technical",
        subject: "App guidance question",
        message: "Please share how to view my saved crop scan history.",
        language: "mr",
      },
    });
    expect(dupRes.statusCode).toBe(409);

    // 3. Farmer cannot access admin contact messages
    const farmerRes = await app.inject({
      method: "GET",
      url: "/api/v1/admin/contact-messages",
      headers: { authorization: "Bearer farmer-token" },
    });
    expect(farmerRes.statusCode).toBe(403);

    // 4. Super Admin lists, reads, updates status & deletes
    const adminList = await app.inject({
      method: "GET",
      url: "/api/v1/admin/contact-messages",
      headers: { authorization: "Bearer admin-token" },
    });
    expect(adminList.statusCode).toBe(200);
    expect(adminList.json().total).toBe(1);

    const patchRes = await app.inject({
      method: "PATCH",
      url: `/api/v1/admin/contact-messages/${msgId}`,
      headers: { authorization: "Bearer admin-token" },
      payload: { status: "in_progress", is_read: true, admin_notes: "Followed up" },
    });
    expect(patchRes.statusCode).toBe(200);
    expect(patchRes.json().status).toBe("in_progress");
    expect(patchRes.json().is_read).toBe(true);

    const delRes = await app.inject({
      method: "DELETE",
      url: `/api/v1/admin/contact-messages/${msgId}`,
      headers: { authorization: "Bearer admin-token" },
    });
    expect(delRes.statusCode).toBe(204);

    // 5. Public announcements endpoint
    const annRes = await app.inject({
      method: "GET",
      url: "/api/v1/public/announcements?language=mr",
    });
    expect(annRes.statusCode).toBe(200);
    expect(annRes.json().items.length).toBe(1);

    await app.close();
  });

  it("builds a complete, deterministic, non-overlapping 10-farmer demo dataset", () => {
    const a = buildDemoDataset();
    const b = buildDemoDataset();

    expect(a.farmers.length).toBe(10);
    expect(a.farms.length).toBe(10);
    expect(a.plots.length).toBe(20);
    expect(a.crops.length).toBe(20);
    expect(a.scans.length).toBe(20);
    expect(a.diary.length).toBe(20);
    expect(a.expenses.length).toBe(20);
    expect(a.followUps.length).toBe(10);
    expect(a.diseases.length).toBe(45); // 15 topics x 3 languages
    expect(a.advisories.length).toBe(45); // 15 advisories x 3 languages
    expect(a.blogs.length).toBe(30); // 10 blogs x 3 languages
    expect(a.announcements.length).toBe(30); // 10 announcements x 3 languages

    // Idempotency: deterministic UUIDs across repeated runs
    expect(a.farms[0].id).toBe(b.farms[0].id);
    expect(a.scans[0].id).toBe(b.scans[0].id);
    expect((a.scans[0].inference_meta as { is_demo: boolean }).is_demo).toBe(true);

    // Plot areas must not exceed farm area
    for (const farm of a.farms) {
      const plotSum = a.plots
        .filter((p) => p.farm_id === farm.id)
        .reduce((acc, p) => acc + Number(p.area), 0);
      expect(plotSum).toBeLessThanOrEqual(Number(farm.area));
    }
  });
});
