import { computeCategoryStatus, type CategoryStatus } from "@/lib/core/budget-engine";
import { fromCents, toCents } from "@/lib/core/money";
import type { TransactionClient } from "@/lib/data/with-org-context";

export interface DashboardCategorySummary {
  categoryId: string;
  categoryName: string;
  /** Id de la asignación (`Budget2CategoryAllocation`) — necesario para ofrecer redistribución entre categorías. */
  allocationId: string;
  budgeted: number;
  spent: number;
  available: number;
  percentUsed: number;
  status: CategoryStatus["status"];
}

export interface DashboardSummary {
  budget: { id: string; name: string; startDate: Date; endDate: Date } | null;
  totalIncome: number;
  totalBudgeted: number;
  totalSpent: number;
  totalAvailable: number;
  percentBudgetUsed: number;
  categories: DashboardCategorySummary[];
  riskiestCategory: DashboardCategorySummary | null;
  mostSavedCategory: DashboardCategorySummary | null;
  /** Días transcurridos/totales/restantes del presupuesto activo — 0 cuando no hay uno (sección 19-24). */
  elapsedDays: number;
  totalDays: number;
  remainingDays: number;
}

async function sumIncome(tx: TransactionClient, organizationId: string, from: Date, to: Date): Promise<number> {
  const result = await tx.income.aggregate({
    where: { organizationId, date: { gte: from, lte: to } },
    _sum: { amount: true },
  });
  return Number(result._sum.amount ?? 0);
}

function emptySummary(totalIncome: number): DashboardSummary {
  return {
    budget: null,
    totalIncome,
    totalBudgeted: 0,
    totalSpent: 0,
    totalAvailable: totalIncome,
    percentBudgetUsed: 0,
    categories: [],
    riskiestCategory: null,
    mostSavedCategory: null,
    elapsedDays: 0,
    totalDays: 0,
    remainingDays: 0,
  };
}

const MS_PER_DAY = 86_400_000;

/**
 * Toma el presupuesto cuyo rango de fechas contiene la fecha actual (si hay
 * varios, el de inicio más reciente) y calcula estado por categoría con el
 * BudgetEngine — nunca se calcula esto en la UI, solo se muestra.
 */
export async function getDashboardSummary(tx: TransactionClient, organizationId: string): Promise<DashboardSummary> {
  const now = new Date();

  const budget = await tx.budget.findFirst({
    where: { organizationId, startDate: { lte: now }, endDate: { gte: now } },
    orderBy: { startDate: "desc" },
    include: { allocations: { include: { category: true } } },
  });

  if (!budget) {
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0);
    return emptySummary(await sumIncome(tx, organizationId, startOfMonth, endOfMonth));
  }

  // Una sola agregación para todas las categorías del presupuesto en vez de un
  // round-trip por allocation: expense.categoryId siempre guarda la categoría
  // padre (incluso cuando también se registró una subcategoría, ver
  // expense-repository.create), así que agrupar por categoryId ya incluye el
  // gasto de las subcategorías sin necesitar un segundo groupBy.
  const categoryIds = budget.allocations.map((allocation) => allocation.categoryId);
  const spentRows = await tx.expense.groupBy({
    by: ["categoryId"],
    where: { organizationId, categoryId: { in: categoryIds }, date: { gte: budget.startDate, lte: budget.endDate } },
    _sum: { amount: true },
  });
  const spentByCategory = new Map(spentRows.map((row) => [row.categoryId, Number(row._sum.amount ?? 0)]));

  const categories: DashboardCategorySummary[] = budget.allocations.map((allocation) => {
    const spentDollars = spentByCategory.get(allocation.categoryId) ?? 0;

    const status = computeCategoryStatus({
      budgeted: toCents(Number(allocation.amount)),
      spent: toCents(spentDollars),
    });

    return {
      categoryId: allocation.categoryId,
      categoryName: allocation.category.name,
      allocationId: allocation.id,
      budgeted: fromCents(status.budgeted),
      spent: fromCents(status.spent),
      available: fromCents(status.available),
      percentUsed: status.percentUsed,
      status: status.status,
    };
  });

  const totalBudgeted = Number(budget.totalAmount);
  const totalSpent = categories.reduce((sum, category) => sum + category.spent, 0);
  const totalIncome = await sumIncome(tx, organizationId, budget.startDate, budget.endDate);

  const riskiestCategory = categories.reduce<DashboardCategorySummary | null>(
    (max, category) => (!max || category.percentUsed > max.percentUsed ? category : max),
    null,
  );
  const mostSavedCategory = categories.reduce<DashboardCategorySummary | null>(
    (min, category) => (!min || category.percentUsed < min.percentUsed ? category : min),
    null,
  );

  const totalDays = Math.max(Math.round((budget.endDate.getTime() - budget.startDate.getTime()) / MS_PER_DAY), 1);
  const elapsedDays = Math.min(
    Math.max(Math.round((now.getTime() - budget.startDate.getTime()) / MS_PER_DAY), 0),
    totalDays,
  );
  const remainingDays = Math.max(Math.ceil((budget.endDate.getTime() - now.getTime()) / MS_PER_DAY), 0);

  return {
    budget: { id: budget.id, name: budget.name, startDate: budget.startDate, endDate: budget.endDate },
    totalIncome,
    totalBudgeted,
    totalSpent,
    totalAvailable: totalBudgeted - totalSpent,
    percentBudgetUsed: totalBudgeted > 0 ? (totalSpent / totalBudgeted) * 100 : 0,
    categories,
    riskiestCategory,
    mostSavedCategory,
    elapsedDays,
    totalDays,
    remainingDays,
  };
}
