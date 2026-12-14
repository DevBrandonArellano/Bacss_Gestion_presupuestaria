import { addMonthsUtc, monthsUntil } from "@/lib/core/goals/goal-progress";
import type { Cents } from "@/lib/core/money";
import { nextOccurrenceAfter, type RecurringFrequency } from "@/lib/core/recurring/schedule";
import type { ScenarioAdjustments } from "@/lib/core/scenarios/simulate";

/**
 * Proyección del saldo a varios meses. Cada mes suma:
 * - lo programado: las ocurrencias de las reglas recurrentes activas desde su
 *   próxima fecha (más las pendientes de confirmar, en el primer mes);
 * - lo variable: el promedio mensual de los movimientos que NO vienen de una
 *   regla, sobre el historial reciente (sin extrapolar menos de un mes);
 * - los ajustes del escenario: el ingreso adicional y el % por categoría se
 *   repiten cada mes; el gasto extra es puntual (primer mes).
 * Fechas date-only en medianoche UTC; montos en centavos.
 */

export const FORECAST_HORIZONS = [3, 6, 9, 12] as const;
export type ForecastHorizon = (typeof FORECAST_HORIZONS)[number];

const DAY_MS = 86_400_000;
const DAYS_PER_MONTH = 30;

export interface ForecastRecurringRule {
  type: "INCOME" | "EXPENSE";
  amountCents: Cents;
  frequency: RecurringFrequency;
  startDate: Date;
  /** Próxima ocurrencia aún no registrada. */
  nextRunDate: Date;
  categoryId: string | null;
}

export interface ForecastBase {
  today: Date;
  /** Saldo actual de las cuentas activas. */
  startBalanceCents: Cents;
  recurring: ForecastRecurringRule[];
  /** Ocurrencias ya vencidas que esperan confirmación. */
  pending: { type: "INCOME" | "EXPENSE"; amountCents: Cents }[];
  /** Totales de movimientos sin regla en los últimos `historyDays` días. */
  variable: { historyDays: number; incomeCents: Cents; expenseByCategory: Record<string, Cents> };
  goals: { id: string; name: string; remainingCents: Cents; targetDate: Date | null }[];
}

export interface ForecastMonth {
  /** 1 = el mes que empieza hoy. */
  month: number;
  start: Date;
  end: Date;
  recurringIncomeCents: Cents;
  variableIncomeCents: Cents;
  recurringExpenseCents: Cents;
  variableExpenseCents: Cents;
  incomeCents: Cents;
  expenseCents: Cents;
  netCents: Cents;
  /** Saldo al cierre del mes. */
  balanceCents: Cents;
}

export interface ForecastGoal {
  id: string;
  name: string;
  remainingCents: Cents;
  /** Meses para cubrir lo que falta destinando todo el excedente promedio; null si no hay excedente. */
  monthsToReach: number | null;
  /** Meses hasta la fecha meta; null sin fecha. */
  monthsLeft: number | null;
  /** ¿Llega a la fecha? null sin fecha. */
  onTime: boolean | null;
  /** ¿Se cubre dentro del horizonte elegido? */
  withinHorizon: boolean;
}

export interface ForecastResult {
  horizon: ForecastHorizon;
  months: ForecastMonth[];
  totals: { incomeCents: Cents; expenseCents: Cents; netCents: Cents; endBalanceCents: Cents };
  lowest: { balanceCents: Cents; month: number };
  /** Primer mes que cierra con saldo negativo; null si nunca. */
  firstNegativeMonth: number | null;
  monthlyNetAverageCents: Cents;
  goals: ForecastGoal[];
}

/** Ventanas de un mes contiguas desde hoy: [hoy, hoy+1m−1d], [hoy+1m, hoy+2m−1d], … */
function monthWindows(today: Date, horizon: number): { start: Date; end: Date }[] {
  return Array.from({ length: horizon }, (_, i) => ({
    start: addMonthsUtc(today, i),
    end: new Date(addMonthsUtc(today, i + 1).getTime() - DAY_MS),
  }));
}

/** Ocurrencias de la regla entre su próxima fecha y `until` (inclusive). */
function occurrences(rule: ForecastRecurringRule, until: Date): Date[] {
  const dates: Date[] = [];
  for (let date = rule.nextRunDate; date.getTime() <= until.getTime(); date = nextOccurrenceAfter(rule.startDate, rule.frequency, date)) {
    dates.push(date);
  }
  return dates;
}

export function forecast(base: ForecastBase, adjustments: ScenarioAdjustments, horizon: ForecastHorizon): ForecastResult {
  const windows = monthWindows(base.today, horizon);
  const horizonEnd = windows[windows.length - 1].end;

  const recurringByMonth = windows.map(() => ({ income: 0, expense: 0 }));
  for (const rule of base.recurring) {
    for (const date of occurrences(rule, horizonEnd)) {
      const index = windows.findIndex((w) => date.getTime() >= w.start.getTime() && date.getTime() <= w.end.getTime());
      // Una próxima fecha ya vencida (el cron aún no corrió) cae en el primer mes.
      const target = recurringByMonth[index === -1 ? 0 : index];
      if (rule.type === "INCOME") target.income += rule.amountCents;
      else target.expense += rule.amountCents;
    }
  }
  for (const item of base.pending) {
    if (item.type === "INCOME") recurringByMonth[0].income += item.amountCents;
    else recurringByMonth[0].expense += item.amountCents;
  }

  // Promedio mensual: con menos de un mes de historia se toma lo observado tal cual.
  const monthly = (cents: Cents) => Math.round((cents * DAYS_PER_MONTH) / Math.max(base.variable.historyDays, DAYS_PER_MONTH));
  const variableIncome = monthly(base.variable.incomeCents);
  const variableExpense = Object.entries(base.variable.expenseByCategory).reduce((sum, [categoryId, cents]) => {
    const percent = adjustments.categories[categoryId]?.budgetPercent ?? 0;
    return sum + Math.max(0, Math.round(monthly(cents) * (1 + percent / 100)));
  }, 0);
  const extraSpend = Object.values(adjustments.categories).reduce((sum, c) => sum + Math.max(0, c.extraSpendCents), 0);

  let balance = base.startBalanceCents;
  const months: ForecastMonth[] = windows.map((window, i) => {
    const recurringIncomeCents = recurringByMonth[i].income;
    const recurringExpenseCents = recurringByMonth[i].expense;
    const variableIncomeCents = variableIncome + adjustments.incomeDeltaCents;
    const variableExpenseCents = variableExpense + (i === 0 ? extraSpend : 0);
    const incomeCents = recurringIncomeCents + variableIncomeCents;
    const expenseCents = recurringExpenseCents + variableExpenseCents;
    const netCents = incomeCents - expenseCents;
    balance += netCents;
    return {
      month: i + 1,
      ...window,
      recurringIncomeCents,
      variableIncomeCents,
      recurringExpenseCents,
      variableExpenseCents,
      incomeCents,
      expenseCents,
      netCents,
      balanceCents: balance,
    };
  });

  const incomeCents = months.reduce((sum, m) => sum + m.incomeCents, 0);
  const expenseCents = months.reduce((sum, m) => sum + m.expenseCents, 0);
  const netCents = incomeCents - expenseCents;
  const lowestMonth = months.reduce((low, m) => (m.balanceCents < low.balanceCents ? m : low), months[0]);
  const monthlyNetAverageCents = Math.round(netCents / horizon);

  const goals: ForecastGoal[] = base.goals.map((goal) => {
    const monthsToReach = goal.remainingCents <= 0 ? 0 : monthlyNetAverageCents > 0 ? Math.ceil(goal.remainingCents / monthlyNetAverageCents) : null;
    const monthsLeft = goal.targetDate ? monthsUntil(base.today, goal.targetDate) : null;
    return {
      id: goal.id,
      name: goal.name,
      remainingCents: goal.remainingCents,
      monthsToReach,
      monthsLeft,
      onTime: monthsLeft === null ? null : monthsToReach !== null && monthsToReach <= monthsLeft,
      withinHorizon: monthsToReach !== null && monthsToReach <= horizon,
    };
  });

  return {
    horizon,
    months,
    totals: { incomeCents, expenseCents, netCents, endBalanceCents: balance },
    lowest: { balanceCents: lowestMonth.balanceCents, month: lowestMonth.month },
    firstNegativeMonth: months.find((m) => m.balanceCents < 0)?.month ?? null,
    monthlyNetAverageCents,
    goals,
  };
}
