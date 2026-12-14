import type { Cents } from "@/lib/core/money";

export type ReportKind = "EXPENSE" | "INCOME";

export interface ReportMovement {
  kind: ReportKind;
  /** Fecha sin hora (medianoche UTC). */
  date: Date;
  amountCents: Cents;
  categoryId: string;
  categoryName: string;
  /** Detalle opcional: el reparto por categoría siempre agrupa por la categoría padre. */
  subcategoryName?: string | null;
  accountName: string;
  description: string;
}

export interface CategoryTotal {
  categoryId: string;
  name: string;
  kind: ReportKind;
  cents: Cents;
  /** Porcentaje del total de su tipo (gasto o ingreso). */
  share: number;
}

export interface MonthTotal {
  month: string;
  incomeCents: Cents;
  expenseCents: Cents;
  netCents: Cents;
}

export interface Report {
  totals: { incomeCents: Cents; expenseCents: Cents; netCents: Cents; count: number };
  byCategory: CategoryTotal[];
  monthly: MonthTotal[];
}

const monthKey = (date: Date) => date.toISOString().slice(0, 7);

/** Meses `YYYY-MM` entre dos fechas, ambos incluidos. */
export function monthsBetween(from: Date, to: Date): string[] {
  const months: string[] = [];
  let year = from.getUTCFullYear();
  let month = from.getUTCMonth();
  const last = to.getUTCFullYear() * 12 + to.getUTCMonth();
  while (year * 12 + month <= last) {
    months.push(`${year}-${String(month + 1).padStart(2, "0")}`);
    month += 1;
    if (month === 12) {
      month = 0;
      year += 1;
    }
  }
  return months;
}

/** Totales, reparto por categoría y evolución mensual de un período. */
export function aggregateReport(movements: ReportMovement[], from: Date, to: Date): Report {
  let incomeCents = 0;
  let expenseCents = 0;
  const categories = new Map<string, Omit<CategoryTotal, "share">>();
  const monthly = new Map(monthsBetween(from, to).map((m) => [m, { month: m, incomeCents: 0, expenseCents: 0, netCents: 0 }]));

  for (const movement of movements) {
    const sign = movement.kind === "INCOME" ? 1 : -1;
    if (movement.kind === "INCOME") incomeCents += movement.amountCents;
    else expenseCents += movement.amountCents;

    const key = `${movement.kind}:${movement.categoryId}`;
    const category = categories.get(key) ?? { categoryId: movement.categoryId, name: movement.categoryName, kind: movement.kind, cents: 0 };
    category.cents += movement.amountCents;
    categories.set(key, category);

    const month = monthly.get(monthKey(movement.date));
    if (month) {
      if (movement.kind === "INCOME") month.incomeCents += movement.amountCents;
      else month.expenseCents += movement.amountCents;
      month.netCents += sign * movement.amountCents;
    }
  }

  const totalOf = (kind: ReportKind) => (kind === "INCOME" ? incomeCents : expenseCents);
  const byCategory = [...categories.values()]
    .map((c) => ({ ...c, share: totalOf(c.kind) > 0 ? (c.cents / totalOf(c.kind)) * 100 : 0 }))
    .sort((a, b) => (a.kind === b.kind ? b.cents - a.cents : a.kind === "EXPENSE" ? -1 : 1));

  return {
    totals: { incomeCents, expenseCents, netCents: incomeCents - expenseCents, count: movements.length },
    byCategory,
    monthly: [...monthly.values()],
  };
}
