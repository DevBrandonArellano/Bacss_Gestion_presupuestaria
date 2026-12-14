import { INTL_TAG, type Locale } from "@/lib/i18n/locales";

/**
 * Formatos por idioma. La moneda es siempre el dólar ($); cambian los
 * separadores y la posición del símbolo. El español conserva el formato que la
 * app tuvo siempre ($1,234.56). Las fechas son date-only en medianoche UTC:
 * `timeZone: "UTC"` evita que un servidor en America/* muestre el día anterior.
 */
export interface Formatters {
  /** `$1,234.56`, `1 234,56 $`, `$ 1.234,56`; negativos con `-` delante. */
  money(amount: number): string;
  /** Sin decimales, para ejes de gráficos. */
  moneyShort(amount: number): string;
  /** 31/12/2026 (12/31/2026 en inglés). */
  date(date: Date): string;
  /** 31 dic 2026 / Dec 31, 2026. */
  dateMedium(date: Date): string;
  /** 5 ene / Jan 5 (ejes de gráficos). */
  dayMonth(date: Date): string;
  /** dic 2026 / Dec 2026. */
  monthYear(date: Date): string;
  /** Fecha y hora local de quien mira (auditoría). */
  dateTime(date: Date): string;
  /** hace 5 minutos / 5 minutes ago…; desde 7 días, la fecha. */
  relative(date: Date, now?: Date): string;
  /** Número con los separadores del idioma. */
  number(value: number, maximumFractionDigits?: number): string;
}

/** Dónde va el símbolo: el número ya viene formateado y sin signo. */
const MONEY_PATTERN: Record<Locale, { numberTag: string; wrap: (n: string) => string }> = {
  es: { numberTag: "en-US", wrap: (n) => "$" + n },
  en: { numberTag: "en-US", wrap: (n) => "$" + n },
  fr: { numberTag: "fr-FR", wrap: (n) => n + " $" },
  pt: { numberTag: "pt-BR", wrap: (n) => "$ " + n },
};

const JUST_NOW: Record<Locale, string> = { es: "hace un momento", en: "just now", fr: "à l’instant", pt: "agora mesmo" };

const cache = new Map<Locale, Formatters>();

export function createFormatters(locale: Locale): Formatters {
  const cached = cache.get(locale);
  if (cached) return cached;

  const tag = INTL_TAG[locale];
  const pattern = MONEY_PATTERN[locale];
  const money2 = new Intl.NumberFormat(pattern.numberTag, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const money0 = new Intl.NumberFormat(pattern.numberTag, { maximumFractionDigits: 0 });
  const zero2 = money2.format(0);
  const zero0 = money0.format(0);
  const date = new Intl.DateTimeFormat(tag, { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "UTC" });
  const dateMedium = new Intl.DateTimeFormat(tag, { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
  const dayMonth = new Intl.DateTimeFormat(tag, { day: "numeric", month: "short", timeZone: "UTC" });
  const monthYear = new Intl.DateTimeFormat(tag, { month: "short", year: "numeric", timeZone: "UTC" });
  const dateTime = new Intl.DateTimeFormat(tag, { dateStyle: "medium", timeStyle: "short" });
  const relative = new Intl.RelativeTimeFormat(tag, { numeric: "always" });

  // Un monto que redondea a cero no lleva signo.
  const signed = (formatted: string, zero: string, negative: boolean) =>
    negative && formatted !== zero ? "-" + pattern.wrap(formatted) : pattern.wrap(formatted);

  const formatters: Formatters = {
    money: (amount) => signed(money2.format(Math.abs(amount)), zero2, amount < 0),
    moneyShort: (amount) => signed(money0.format(Math.abs(amount)), zero0, amount < 0),
    date: (value) => date.format(value),
    dateMedium: (value) => dateMedium.format(value),
    dayMonth: (value) => dayMonth.format(value),
    monthYear: (value) => monthYear.format(value),
    dateTime: (value) => dateTime.format(value),
    relative: (value, now = new Date()) => {
      const minutes = Math.floor(Math.max(0, now.getTime() - value.getTime()) / 60_000);
      if (minutes < 1) return JUST_NOW[locale];
      if (minutes < 60) return relative.format(-minutes, "minute");
      const hours = Math.floor(minutes / 60);
      if (hours < 24) return relative.format(-hours, "hour");
      const days = Math.floor(hours / 24);
      if (days < 7) return relative.format(-days, "day");
      return date.format(value);
    },
    number: (value, maximumFractionDigits = 0) => new Intl.NumberFormat(tag, { maximumFractionDigits }).format(value),
  };
  cache.set(locale, formatters);
  return formatters;
}
