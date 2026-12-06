import { toCents } from "@/lib/core/money";
import type { ForecastBase } from "@/lib/core/scenarios/forecast";
import { safeParseTemplate } from "@/lib/data/recurring/template";
import { accountRepository } from "@/lib/data/repositories/account-repository";
import { goalRepository } from "@/lib/data/repositories/goal-repository";
import type { TransactionClient } from "@/lib/data/with-org-context";

const DAY_MS = 86_400_000;
/** Historial que se promedia para lo variable. */
export const FORECAST_HISTORY_DAYS = 90;

export const forecastRepository = {
  /**
   * Datos de partida de la proyección (lib/core/scenarios/forecast.ts). Solo
   * lectura y siempre acotado a la organización (además de RLS).
   */
  async base(tx: TransactionClient, organizationId: string, today: Date): Promise<ForecastBase> {
    const accounts = await accountRepository.listWithBalances(tx, organizationId);
    const startBalanceCents = accounts.filter((a) => !a.isArchived).reduce((sum, a) => sum + a.balance, 0);

    // Una plantilla inválida no rompe la proyección: esa regla tampoco puede generar movimientos.
    const rules = await tx.recurringRule.findMany({ where: { organizationId, isActive: true }, orderBy: { nextRunDate: "asc" } });
    const recurring = rules.flatMap((rule) => {
      const parsed = safeParseTemplate(rule.type, rule.templateData);
      if (!parsed.success) return [];
      return [
        {
          type: rule.type,
          amountCents: toCents(parsed.data.template.amount),
          frequency: rule.frequency,
          startDate: rule.startDate,
          nextRunDate: rule.nextRunDate,
          categoryId: parsed.data.template.categoryId,
        },
      ];
    });

    const pendingRows = await tx.recurringOccurrence.findMany({ where: { organizationId, status: "PENDING" }, include: { rule: true } });
    const pending = pendingRows.flatMap((occurrence) => {
      const parsed = safeParseTemplate(occurrence.rule.type, occurrence.rule.templateData);
      return parsed.success ? [{ type: occurrence.rule.type, amountCents: toCents(parsed.data.template.amount) }] : [];
    });

    // Ventana del promedio: los últimos 90 días, o desde el primer movimiento si la organización es más nueva.
    const firstExpense = await tx.expense.aggregate({ where: { organizationId }, _min: { date: true } });
    const firstIncome = await tx.income.aggregate({ where: { organizationId }, _min: { date: true } });
    const firstDates = [firstExpense._min.date, firstIncome._min.date].filter((date): date is Date => date !== null);
    const windowStart = new Date(today.getTime() - (FORECAST_HISTORY_DAYS - 1) * DAY_MS);
    const first = firstDates.length > 0 ? new Date(Math.min(...firstDates.map((date) => date.getTime()))) : windowStart;
    const from = first.getTime() > windowStart.getTime() ? first : windowStart;
    const historyDays = Math.round((today.getTime() - from.getTime()) / DAY_MS) + 1;
    const range = { gte: from, lt: new Date(today.getTime() + DAY_MS) };

    // Solo lo que no generó una regla: lo programado ya está en `recurring`.
    const expenseGroups = await tx.expense.groupBy({
      by: ["categoryId"],
      where: { organizationId, recurringRuleId: null, date: range },
      _sum: { amount: true },
    });
    const incomeSum = await tx.income.aggregate({ where: { organizationId, recurringRuleId: null, date: range }, _sum: { amount: true } });

    const goals = await goalRepository.list(tx, organizationId, today);

    return {
      today,
      startBalanceCents,
      recurring,
      pending,
      variable: {
        historyDays,
        incomeCents: incomeSum._sum.amount ? toCents(incomeSum._sum.amount.toString()) : 0,
        expenseByCategory: Object.fromEntries(
          expenseGroups.filter((g) => g._sum.amount !== null).map((g) => [g.categoryId, toCents(g._sum.amount!.toString())]),
        ),
      },
      goals: goals
        .filter((goal) => goal.progress.remainingCents > 0)
        .map((goal) => ({ id: goal.id, name: goal.name, remainingCents: goal.progress.remainingCents, targetDate: goal.targetDate })),
    };
  },
};
