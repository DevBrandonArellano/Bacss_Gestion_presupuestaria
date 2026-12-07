import { parseDateOnly } from "@/lib/core/import/values";
import { todayDateOnly } from "@/lib/format";
import type { ReportFilters } from "@/lib/data/repositories/report-repository";

const MAX_RANGE_DAYS = 366 * 5;
const iso = (date: Date) => date.toISOString().slice(0, 10);

export interface ParsedReportFilters extends ReportFilters {
  /** Valores tal como van en el formulario y en los enlaces (`YYYY-MM-DD`). */
  fromIso: string;
  toIso: string;
  /** Aviso cuando hubo que corregir lo que venía en la URL (en español, para registros y tests). */
  notice: string | null;
  /** El mismo aviso como clave de `d.reports.notices`, para mostrarlo en el idioma de quien mira. */
  noticeCode: ReportNoticeCode | null;
}

export type ReportNoticeCode = "invalidDate" | "swapped" | "tooLong";

const NOTICES: Record<ReportNoticeCode, string> = {
  invalidDate: "Una de las fechas no era válida y se usó el valor por defecto.",
  swapped: "La fecha inicial era posterior a la final: se intercambiaron.",
  tooLong: "El período máximo es de 5 años: se recortó el inicio.",
};

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

/**
 * Filtros del reporte desde la URL (página y exportación usan los mismos).
 * Por defecto: desde el primer día de hace 5 meses hasta hoy. Fechas inválidas
 * o un rango invertido o demasiado largo se corrigen y se avisa.
 */
export function parseReportFilters(params: Record<string, string | string[] | undefined>, today: Date = todayDateOnly()): ParsedReportFilters {
  const defaultFrom = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() - 5, 1));
  const rawFrom = first(params.desde);
  const rawTo = first(params.hasta);
  let from = (rawFrom && parseDateOnly(rawFrom)) || defaultFrom;
  let to = (rawTo && parseDateOnly(rawTo)) || today;
  let noticeCode: ReportNoticeCode | null = null;
  if ((rawFrom && !parseDateOnly(rawFrom)) || (rawTo && !parseDateOnly(rawTo))) noticeCode = "invalidDate";
  if (from > to) {
    [from, to] = [to, from];
    noticeCode = "swapped";
  }
  if ((to.getTime() - from.getTime()) / 86_400_000 > MAX_RANGE_DAYS) {
    from = new Date(to.getTime() - MAX_RANGE_DAYS * 86_400_000);
    noticeCode = "tooLong";
  }
  const id = (value: string | undefined) => (value && /^[0-9a-f-]{36}$/i.test(value) ? value : null);
  return {
    from,
    to,
    fromIso: iso(from),
    toIso: iso(to),
    accountId: id(first(params.cuenta)),
    categoryId: id(first(params.categoria)),
    notice: noticeCode ? NOTICES[noticeCode] : null,
    noticeCode,
  };
}

/** Query string de unos filtros (para el enlace de exportación). */
export function reportQuery(filters: ParsedReportFilters): string {
  const query = new URLSearchParams({ desde: filters.fromIso, hasta: filters.toIso });
  if (filters.accountId) query.set("cuenta", filters.accountId);
  if (filters.categoryId) query.set("categoria", filters.categoryId);
  return query.toString();
}
