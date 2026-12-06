import { aggregateReport, type Report, type ReportMovement } from "@/lib/core/reports/aggregate";
import { toCents } from "@/lib/core/money";
import type { TransactionClient } from "@/lib/data/with-org-context";

export interface ReportFilters {
  from: Date;
  to: Date;
  accountId?: string | null;
  categoryId?: string | null;
}

export interface ReportResult {
  report: Report;
  movements: ReportMovement[];
}

/** Máximo de movimientos por reporte: protege memoria y tiempo de respuesta. */
export const MAX_REPORT_MOVEMENTS = 20_000;

export const reportRepository = {
  async build(tx: TransactionClient, organizationId: string, filters: ReportFilters): Promise<ReportResult> {
    // Hasta el final del día `to`: un movimiento guardado con hora ese día también entra.
    const date = { gte: filters.from, lt: new Date(filters.to.getTime() + 86_400_000) };
    const accountId = filters.accountId || undefined;
    const categoryId = filters.categoryId || undefined;
    const include = { account: { select: { name: true } }, category: { select: { name: true } } } as const;

    const expenses = await tx.expense.findMany({
      where: {
        organizationId,
        date,
        accountId,
        ...(categoryId ? { OR: [{ categoryId }, { subcategoryId: categoryId }] } : {}),
      },
      include: { ...include, subcategory: { select: { name: true } } },
      take: MAX_REPORT_MOVEMENTS,
    });
    const incomes = await tx.income.findMany({
      where: { organizationId, date, accountId, categoryId },
      include,
      take: MAX_REPORT_MOVEMENTS,
    });

    const movements: ReportMovement[] = [
      ...expenses.map((e) => ({
        kind: "EXPENSE" as const,
        date: e.date,
        amountCents: toCents(e.amount.toString()),
        categoryId: e.categoryId,
        categoryName: e.category.name,
        subcategoryName: e.subcategory?.name ?? null,
        accountName: e.account.name,
        description: e.description,
      })),
      ...incomes.map((i) => ({
        kind: "INCOME" as const,
        date: i.date,
        amountCents: toCents(i.amount.toString()),
        categoryId: i.categoryId,
        categoryName: i.category.name,
        accountName: i.account.name,
        description: i.description,
      })),
    ].sort((a, b) => a.date.getTime() - b.date.getTime() || a.description.localeCompare(b.description));

    return { report: aggregateReport(movements, filters.from, filters.to), movements };
  },
};
