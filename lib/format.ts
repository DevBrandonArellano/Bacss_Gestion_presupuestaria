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
