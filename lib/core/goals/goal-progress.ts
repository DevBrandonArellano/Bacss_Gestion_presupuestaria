import type { Cents } from "@/lib/core/money";

/**
 * Progreso de una meta financiera. Fechas date-only en medianoche UTC (mismo
 * criterio que el resto de la app); montos en centavos enteros.
 */

/** NEW: menos de un mes de vida y sin aportes propios todavía (no tiene sentido llamarla "atrasada"). */
export type GoalStatus = "COMPLETED" | "ON_TRACK" | "BEHIND" | "OVERDUE" | "NO_DATE" | "NEW";

export interface GoalContributionInput {
  date: Date;
  /** Positivo = aporte; negativo = retiro. */
  amountCents: Cents;
  /** Lo ya ahorrado al crear la meta: aparece en el historial pero no es ritmo de ahorro. */
  isOpening?: boolean;
}

export interface GoalProgressInput {
  targetCents: Cents;
  currentCents: Cents;
  targetDate: Date | null;
  today: Date;
  contributions: GoalContributionInput[];
  /** Creación de la meta: el ritmo se promedia sobre el tiempo transcurrido desde aquí (máx. 3 meses, mín. 1). */
  startDate?: Date;
}

export interface GoalProgress {
  status: GoalStatus;
  /** 0–100, truncado: solo es 100 cuando la meta está cumplida. */
  percent: number;
  remainingCents: Cents;
  /** Lo que hay que aportar por mes para llegar a la fecha; null sin fecha meta. */
  monthlyNeededCents: Cents | null;
  /** Aporte neto mensual promedio de los últimos 3 meses. */
  monthlyPaceCents: Cents;
  /** Fecha estimada al ritmo actual; null si ya se cumplió o el ritmo no es positivo. */
  projectedDate: Date | null;
}

const DAY_MS = 86_400_000;
const PACE_WINDOW_DAYS = 90;
const DAYS_PER_MONTH = 30;

/** Meses calendario hasta `target`, redondeando hacia arriba; 0 si ya llegó. */
export function monthsUntil(today: Date, target: Date): number {
  if (target.getTime() <= today.getTime()) return 0;
  let months = (target.getUTCFullYear() - today.getUTCFullYear()) * 12 + (target.getUTCMonth() - today.getUTCMonth());
  if (target.getUTCDate() > today.getUTCDate()) months += 1;
  return Math.max(months, 1);
}

/** Suma meses conservando el día (recortado al último día del mes destino). */
export function addMonthsUtc(date: Date, months: number): Date {
  const year = date.getUTCFullYear();
  const month = date.getUTCMonth() + months;
  const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  return new Date(Date.UTC(year, month, Math.min(date.getUTCDate(), lastDay)));
}

export function computeGoalProgress(input: GoalProgressInput): GoalProgress {
  const { targetCents, currentCents, targetDate, today, contributions, startDate } = input;
  const remainingCents = Math.max(0, targetCents - currentCents);
  const percent = targetCents <= 0 ? 100 : Math.min(100, Math.floor((currentCents / targetCents) * 100));

  const ageDays = startDate ? Math.max(0, Math.floor((today.getTime() - startDate.getTime()) / DAY_MS)) : Infinity;
  const windowDays = Math.min(PACE_WINDOW_DAYS, ageDays);
  const windowStart = today.getTime() - PACE_WINDOW_DAYS * DAY_MS;
  const ownInWindow = contributions.filter(
    (c) => !c.isOpening && c.date.getTime() > windowStart && c.date.getTime() <= today.getTime(),
  );
  const netInWindow = ownInWindow.reduce((total, c) => total + c.amountCents, 0);
  const windowMonths = Math.max(1, windowDays / DAYS_PER_MONTH);
  const monthlyPaceCents = Math.max(0, Math.ceil(netInWindow / windowMonths));

  if (remainingCents === 0) {
    return { status: "COMPLETED", percent: 100, remainingCents: 0, monthlyNeededCents: 0, monthlyPaceCents, projectedDate: null };
  }

  const projectedDate =
    monthlyPaceCents > 0 ? addMonthsUtc(today, Math.ceil(remainingCents / monthlyPaceCents)) : null;

  if (!targetDate) {
    return { status: "NO_DATE", percent, remainingCents, monthlyNeededCents: null, monthlyPaceCents, projectedDate };
  }

  if (targetDate.getTime() < today.getTime()) {
    return { status: "OVERDUE", percent, remainingCents, monthlyNeededCents: remainingCents, monthlyPaceCents, projectedDate };
  }

  const monthsLeft = Math.max(1, monthsUntil(today, targetDate));
  const monthlyNeededCents = Math.ceil(remainingCents / monthsLeft);
  const isNew = ageDays < DAYS_PER_MONTH && ownInWindow.length === 0;
  return {
    status: isNew ? "NEW" : monthlyPaceCents >= monthlyNeededCents ? "ON_TRACK" : "BEHIND",
    percent,
    remainingCents,
    monthlyNeededCents,
    monthlyPaceCents,
    projectedDate,
  };
}
