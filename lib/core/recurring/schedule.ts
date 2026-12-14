/**
 * Calendario de reglas recurrentes. Fechas date-only en medianoche UTC.
 *
 * Cada ocurrencia se calcula desde la fecha de inicio (`startDate + n períodos`)
 * y no sumando un período a la anterior: así una regla que empieza el 31 cae el
 * 28 en febrero y vuelve al 31 en marzo, en vez de quedarse en el 28 para siempre.
 */

export type RecurringFrequency = "WEEKLY" | "MONTHLY" | "QUARTERLY" | "ANNUAL";

const DAY_MS = 86_400_000;
const MONTHS: Record<Exclude<RecurringFrequency, "WEEKLY">, number> = { MONTHLY: 1, QUARTERLY: 3, ANNUAL: 12 };

/** Máximo de ocurrencias atrasadas que se generan en una corrida. */
export const DEFAULT_CATCH_UP_LIMIT = 12;

export function occurrenceDate(startDate: Date, frequency: RecurringFrequency, index: number): Date {
  if (frequency === "WEEKLY") return new Date(startDate.getTime() + index * 7 * DAY_MS);
  const year = startDate.getUTCFullYear();
  const month = startDate.getUTCMonth() + index * MONTHS[frequency];
  const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  return new Date(Date.UTC(year, month, Math.min(startDate.getUTCDate(), lastDay)));
}

/** Índice de la primera ocurrencia en o después de `date`. */
function firstIndexOnOrAfter(startDate: Date, frequency: RecurringFrequency, date: Date): number {
  if (date.getTime() <= startDate.getTime()) return 0;
  // Estimación directa y ajuste fino (evita iterar años de ocurrencias semanales).
  const periodDays = frequency === "WEEKLY" ? 7 : MONTHS[frequency] * 30.436875;
  let index = Math.max(0, Math.floor((date.getTime() - startDate.getTime()) / DAY_MS / periodDays) - 1);
  while (occurrenceDate(startDate, frequency, index).getTime() < date.getTime()) index += 1;
  while (index > 0 && occurrenceDate(startDate, frequency, index - 1).getTime() >= date.getTime()) index -= 1;
  return index;
}

/** Primera ocurrencia estrictamente posterior a `date`. */
export function nextOccurrenceAfter(startDate: Date, frequency: RecurringFrequency, date: Date): Date {
  return occurrenceDate(startDate, frequency, firstIndexOnOrAfter(startDate, frequency, new Date(date.getTime() + DAY_MS)));
}

export interface ScheduledRule {
  startDate: Date;
  frequency: RecurringFrequency;
  nextRunDate: Date;
}

/**
 * Ocurrencias vencidas (de `nextRunDate` a `today`, inclusive) y la siguiente
 * fecha a programar. Si hay más atrasadas que `limit`, se conservan las más
 * recientes y las demás se saltan.
 */
export function dueOccurrences(
  rule: ScheduledRule,
  today: Date,
  limit: number = DEFAULT_CATCH_UP_LIMIT,
): { dates: Date[]; nextRunDate: Date } {
  if (rule.nextRunDate.getTime() > today.getTime()) return { dates: [], nextRunDate: rule.nextRunDate };

  const first = firstIndexOnOrAfter(rule.startDate, rule.frequency, rule.nextRunDate);
  const afterToday = firstIndexOnOrAfter(rule.startDate, rule.frequency, new Date(today.getTime() + DAY_MS));
  const from = Math.max(first, afterToday - limit);
  const dates: Date[] = [];
  for (let index = from; index < afterToday; index += 1) dates.push(occurrenceDate(rule.startDate, rule.frequency, index));
  return { dates, nextRunDate: occurrenceDate(rule.startDate, rule.frequency, afterToday) };
}
