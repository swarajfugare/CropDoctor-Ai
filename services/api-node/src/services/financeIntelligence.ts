export const INCOME_CATEGORIES = new Set([
  "crop_sales",
  "harvest_sales",
  "other_income",
  "income",
  "harvest_income",
]);

export function isIncomeCategory(category: string): boolean {
  return INCOME_CATEGORIES.has(category.trim().toLowerCase());
}

export interface LedgerRowInput {
  crop_id: string | null;
  category: string;
  amount: number | string;
  currency: string;
  expense_date: string;
}

export interface CropRefInput {
  id: string;
  crop_name: string;
}

export interface FinancialSummaryResult {
  total_income: number;
  total_expenses: number;
  net_balance: number;
  currency: string;
  expense_by_category: Array<{ category: string; total: number }>;
  income_by_category: Array<{ category: string; total: number }>;
  crop_profitability: Array<{
    crop_id: string | null;
    crop_name: string;
    income: number;
    expenses: number;
    net_profit: number;
  }>;
  monthly_summary: Array<{ period: string; income: number; expenses: number; net: number }>;
  yearly_summary: Array<{ period: string; income: number; expenses: number; net: number }>;
}

function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

export function calculateFinancialSummary(
  rows: LedgerRowInput[],
  crops: CropRefInput[],
): FinancialSummaryResult {
  const cropNameMap = new Map(crops.map((c) => [c.id, c.crop_name]));
  let totalIncome = 0;
  let totalExpenses = 0;
  let currency = "INR";

  const expByCat = new Map<string, number>();
  const incByCat = new Map<string, number>();
  const cropMap = new Map<
    string,
    { crop_id: string | null; crop_name: string; income: number; expenses: number }
  >();
  const monthMap = new Map<string, { income: number; expenses: number }>();
  const yearMap = new Map<string, { income: number; expenses: number }>();

  for (const r of rows) {
    const amt = Number(r.amount ?? 0);
    if (!Number.isFinite(amt) || amt < 0) continue;
    if (r.currency) currency = r.currency;
    const cat = r.category.trim().toLowerCase() || "other";
    const income = isIncomeCategory(cat);

    const cropKey = r.crop_id ?? "__general__";
    const cropLabel = (r.crop_id ? cropNameMap.get(r.crop_id) : null) ?? "General Farm";
    const cropEntry = cropMap.get(cropKey) ?? {
      crop_id: r.crop_id,
      crop_name: cropLabel,
      income: 0,
      expenses: 0,
    };

    const monthKey = (r.expense_date ?? "").slice(0, 7) || "unknown";
    const yearKey = (r.expense_date ?? "").slice(0, 4) || "unknown";
    const mEntry = monthMap.get(monthKey) ?? { income: 0, expenses: 0 };
    const yEntry = yearMap.get(yearKey) ?? { income: 0, expenses: 0 };

    if (income) {
      totalIncome += amt;
      incByCat.set(cat, (incByCat.get(cat) ?? 0) + amt);
      cropEntry.income += amt;
      mEntry.income += amt;
      yEntry.income += amt;
    } else {
      totalExpenses += amt;
      expByCat.set(cat, (expByCat.get(cat) ?? 0) + amt);
      cropEntry.expenses += amt;
      mEntry.expenses += amt;
      yEntry.expenses += amt;
    }

    cropMap.set(cropKey, cropEntry);
    monthMap.set(monthKey, mEntry);
    yearMap.set(yearKey, yEntry);
  }

  return {
    total_income: round2(totalIncome),
    total_expenses: round2(totalExpenses),
    net_balance: round2(totalIncome - totalExpenses),
    currency,
    expense_by_category: [...expByCat.entries()]
      .sort(([, a], [, b]) => b - a)
      .map(([category, total]) => ({ category, total: round2(total) })),
    income_by_category: [...incByCat.entries()]
      .sort(([, a], [, b]) => b - a)
      .map(([category, total]) => ({ category, total: round2(total) })),
    crop_profitability: [...cropMap.values()]
      .map((c) => ({
        crop_id: c.crop_id,
        crop_name: c.crop_name,
        income: round2(c.income),
        expenses: round2(c.expenses),
        net_profit: round2(c.income - c.expenses),
      }))
      .sort((a, b) => b.expenses + b.income - (a.expenses + a.income)),
    monthly_summary: [...monthMap.entries()]
      .sort(([a], [b]) => b.localeCompare(a))
      .map(([period, v]) => ({
        period,
        income: round2(v.income),
        expenses: round2(v.expenses),
        net: round2(v.income - v.expenses),
      })),
    yearly_summary: [...yearMap.entries()]
      .sort(([a], [b]) => b.localeCompare(a))
      .map(([period, v]) => ({
        period,
        income: round2(v.income),
        expenses: round2(v.expenses),
        net: round2(v.income - v.expenses),
      })),
  };
}
