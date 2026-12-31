import { SignJWT } from "jose";
import { describe, expect, it } from "vitest";
import { buildApp } from "../src/app.js";
import { loadConfig } from "../src/config/env.js";
import { calculateFinancialSummary, isIncomeCategory } from "../src/services/financeIntelligence.js";

const JWT_SECRET = "test-secret-key-at-least-32-chars-long";

async function signJwt(sub: string) {
  const key = new TextEncoder().encode(JWT_SECRET);
  const now = Math.floor(Date.now() / 1000);
  return new SignJWT({ email: `${sub}@example.com`, role: "authenticated" })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(sub)
    .setAudience("authenticated")
    .setIssuedAt(now - 60)
    .setExpirationTime(now + 3600)
    .sign(key);
}

describe("Phase 13 Financial Intelligence & Lifecycle Calculations", () => {
  it("classifies income vs expenses accurately without double counting", () => {
    expect(isIncomeCategory("crop_sales")).toBe(true);
    expect(isIncomeCategory("harvest_sales")).toBe(true);
    expect(isIncomeCategory("other_income")).toBe(true);
    expect(isIncomeCategory("seeds")).toBe(false);
    expect(isIncomeCategory("fertilizers")).toBe(false);

    const crop1 = "11111111-1111-4111-8111-111111111111";
    const crop2 = "22222222-2222-4222-8222-222222222222";
    const summary = calculateFinancialSummary(
      [
        { crop_id: crop1, category: "seeds", amount: 1200.5, currency: "INR", expense_date: "2026-06-05" },
        { crop_id: crop1, category: "fertilizers", amount: 800, currency: "INR", expense_date: "2026-06-15" },
        { crop_id: crop1, category: "harvest_sales", amount: 4500.75, currency: "INR", expense_date: "2026-08-20" },
        { crop_id: crop2, category: "irrigation", amount: 500, currency: "INR", expense_date: "2026-07-02" },
        { crop_id: null, category: "other_income", amount: 300, currency: "INR", expense_date: "2026-08-25" },
      ],
      [
        { id: crop1, crop_name: "Tomato" },
        { id: crop2, crop_name: "Onion" },
      ],
    );

    expect(summary.total_income).toBe(4800.75);
    expect(summary.total_expenses).toBe(2500.5);
    expect(summary.net_balance).toBe(2300.25);
    expect(summary.currency).toBe("INR");

    const tomato = summary.crop_profitability.find((c) => c.crop_name === "Tomato");
    expect(tomato).toEqual({
      crop_id: crop1,
      crop_name: "Tomato",
      income: 4500.75,
      expenses: 2000.5,
      net_profit: 2500.25,
    });

    expect(summary.monthly_summary[0]).toEqual({
      period: "2026-08",
      income: 4800.75,
      expenses: 0,
      net: 4800.75,
    });
    expect(summary.yearly_summary).toEqual([
      { period: "2026", income: 4800.75, expenses: 2500.5, net: 2300.25 },
    ]);
  });

  it("enforces auth and date validation on /api/v1/finance/* and /api/v1/calendar", async () => {
    const app = await buildApp({
      config: loadConfig({ NODE_ENV: "test", SUPABASE_JWT_SECRET: JWT_SECRET }),
    });
    expect((await app.inject({ method: "GET", url: "/api/v1/finance/summary" })).statusCode).toBe(401);
    expect((await app.inject({ method: "GET", url: "/api/v1/finance/export.csv" })).statusCode).toBe(401);
    expect((await app.inject({ method: "GET", url: "/api/v1/calendar" })).statusCode).toBe(401);

    const token = await signJwt("aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa");
    const badRange = await app.inject({
      method: "GET",
      url: "/api/v1/finance/summary?date_from=2026-07-10&date_to=2026-07-01",
      headers: { authorization: `Bearer ${token}` },
    });
    expect(badRange.statusCode).toBe(422);
  });
});
