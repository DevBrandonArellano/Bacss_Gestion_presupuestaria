function withSign(formatted: string, negative: boolean): string {
  return negative ? `-$${formatted}` : `$${formatted}`;
}

/** Formato de dinero de la UI: `$1,234.56`; negativos como `-$300.00`. */
export function formatMoney(amount: number): string {
  const formatted = Math.abs(amount).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  // Un monto que redondea a 0.00 no lleva signo.
  return withSign(formatted, amount < 0 && formatted !== "0.00");
}

/** Formato compacto sin decimales para ejes y tooltips de gráficos: `$1,235`. */
export function formatMoneyShort(amount: number): string {
  const formatted = Math.abs(amount).toLocaleString("en-US", { maximumFractionDigits: 0 });
  return withSign(formatted, amount < 0 && formatted !== "0");
}

// timeZone: "UTC" evita que un servidor en timezone negativo (America/*) muestre
// un día antes: estas fechas son date-only, coercidas a medianoche UTC.
export function formatDate(date: Date): string {
  return new Intl.DateTimeFormat("es", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "UTC" }).format(date);
}

/** Fecha date-only (medianoche UTC) como `yyyy-mm-dd`, para `<input type="date">`. */
export function toDateInputValue(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/** "hace 5 minutos", "hace 2 días"…; desde 7 días, la fecha. Sin zona horaria: no depende del servidor. */
export function formatRelative(date: Date, now: Date = new Date()): string {
  const minutes = Math.floor(Math.max(0, now.getTime() - date.getTime()) / 60_000);
  const plural = (n: number, unit: string) => `hace ${n} ${unit}${n === 1 ? "" : "s"}`;
  if (minutes < 1) return "hace un momento";
  if (minutes < 60) return plural(minutes, "minuto");
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return plural(hours, "hora");
  const days = Math.floor(hours / 24);
  if (days < 7) return plural(days, "día");
  return formatDate(date);
}

/** Hoy como fecha date-only: la fecha local a medianoche UTC (criterio de `<input type="date">`). */
export function todayDateOnly(now: Date = new Date()): Date {
  return new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
}
