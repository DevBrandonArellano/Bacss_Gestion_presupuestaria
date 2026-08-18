import { computeCategoryStatus, type CategoryStatus } from "@/lib/core/budget-engine";
import { fromCents, toCents } from "@/lib/core/money";
import { expenseRepository } from "@/lib/data/repositories/expense-repository";
import { prisma } from "@/lib/data/prisma";

export interface DashboardCategorySummary {
  categoryId: string;
  categoryName: string;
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
}

async function sumIncome(organizationId: string, from: Date, to: Date): Promise<number> {
  const result = await prisma.income.aggregate({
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
  };
}

/**
 * Toma el presupuesto cuyo rango de fechas contiene la fecha actual (si hay
 * varios, el de inicio más reciente) y calcula estado por categoría con el
 * BudgetEngine — nunca se calcula esto en la UI, solo se muestra.
 */
export async function getDashboardSummary(organizationId: string): Promise<DashboardSummary> {
  const now = new Date();

  const budget = await prisma.budget.findFirst({
    where: { organizationId, startDate: { lte: now }, endDate: { gte: now } },
    orderBy: { startDate: "desc" },
    include: { allocations: { include: { category: true } } },
  });

  if (!budget) {
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0);
    return emptySummary(await sumIncome(organizationId, startOfMonth, endOfMonth));
  }

  const categories: DashboardCategorySummary[] = await Promise.all(
    budget.allocations.map(async (allocation) => {
      const spentDollars = await expenseRepository.sumByCategory(
        organizationId,
        allocation.categoryId,
        budget.startDate,
        budget.endDate,
      );

      const status = computeCategoryStatus({
        budgeted: toCents(Number(allocation.amount)),
        spent: toCents(spentDollars),
      });

      return {
        categoryId: allocation.categoryId,
        categoryName: allocation.category.name,
        budgeted: fromCents(status.budgeted),
        spent: fromCents(status.spent),
        available: fromCents(status.available),
        percentUsed: status.percentUsed,
        status: status.status,
      };
    }),
  );

  const totalBudgeted = Number(budget.totalAmount);
  const totalSpent = categories.reduce((sum, category) => sum + category.spent, 0);
  const totalIncome = await sumIncome(organizationId, budget.startDate, budget.endDate);

  const riskiestCategory = categories.reduce<DashboardCategorySummary | null>(
    (max, category) => (!max || category.percentUsed > max.percentUsed ? category : max),
    null,
  );
  const mostSavedCategory = categories.reduce<DashboardCategorySummary | null>(
    (min, category) => (!min || category.percentUsed < min.percentUsed ? category : min),
    null,
  );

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
  };
}
