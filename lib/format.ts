/** Formato de dinero de la UI: `$1,234.56` (igual al que ya usaban las páginas). */
export function formatMoney(amount: number): string {
  return `$${amount.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

/** Formato compacto sin decimales para ejes y tooltips de gráficos: `$1,235`. */
export function formatMoneyShort(amount: number): string {
  return `$${amount.toLocaleString("en-US", { maximumFractionDigits: 0 })}`;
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
