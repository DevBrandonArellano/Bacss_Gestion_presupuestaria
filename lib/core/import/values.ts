import type { Cents } from "@/lib/core/money";

/** Minúsculas, sin tildes ni diacríticos y con espacios colapsados (para comparar textos). */
export function normalizeText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Monto en centavos desde formatos de extracto: `1.234,56`, `1,234.56`,
 * `-12,50`, `(45.00)` (negativo contable), con o sin símbolo de moneda.
 * Con un solo separador seguido de exactamente 3 dígitos se lo toma como
 * separador de miles (`1.234` = 1234); si no, como decimal.
 */
export function parseAmountCents(raw: string): Cents | null {
  let text = raw.trim();
  let negative = false;
  if (/^\(.*\)$/.test(text)) {
    negative = true;
    text = text.slice(1, -1);
  }
  text = text.replace(/[^\d.,-]/g, "");
  if (text.startsWith("-")) {
    negative = !negative;
    text = text.slice(1);
  }
  if (!/^[\d.,]+$/.test(text) || !/\d/.test(text)) return null;

  const lastDot = text.lastIndexOf(".");
  const lastComma = text.lastIndexOf(",");
  let integerPart = text;
  let decimalPart = "";

  if (lastDot !== -1 && lastComma !== -1) {
    const decimalIndex = Math.max(lastDot, lastComma);
    const thousands = decimalIndex === lastDot ? "," : ".";
    integerPart = text.slice(0, decimalIndex);
    decimalPart = text.slice(decimalIndex + 1);
    if (integerPart.includes(decimalIndex === lastDot ? "." : ",")) return null;
    if (!isGroupedThousands(integerPart, thousands)) return null;
    integerPart = integerPart.split(thousands).join("");
  } else if (lastDot !== -1 || lastComma !== -1) {
    const separator = lastDot !== -1 ? "." : ",";
    const parts = text.split(separator);
    if (parts.length > 2 || (parts.length === 2 && parts[1].length === 3 && parts[0] !== "0")) {
      if (!isGroupedThousands(text, separator)) return null;
      integerPart = parts.join("");
    } else {
      [integerPart, decimalPart] = parts;
    }
  }

  if (!/^\d+$/.test(integerPart || "0") || !/^\d{0,2}$/.test(decimalPart)) return null;
  const cents = Number(integerPart || "0") * 100 + Number(decimalPart.padEnd(2, "0") || "0");
  return negative ? -cents : cents;
}

function isGroupedThousands(value: string, separator: string): boolean {
  const groups = value.split(separator);
  return /^\d{1,3}$/.test(groups[0]) && groups.slice(1).every((group) => /^\d{3}$/.test(group));
}

/** Fecha date-only (medianoche UTC) desde `dd/mm/aaaa` (también `-` o `.`, año de 2 dígitos) o ISO. */
export function parseDateOnly(raw: string): Date | null {
  const text = raw.trim();
  let year: number;
  let month: number;
  let day: number;

  const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})(?:[T ].*)?$/.exec(text);
  const dmy = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2}|\d{4})$/.exec(text);
  if (iso) {
    [year, month, day] = [Number(iso[1]), Number(iso[2]), Number(iso[3])];
  } else if (dmy) {
    [day, month, year] = [Number(dmy[1]), Number(dmy[2]), Number(dmy[3])];
    if (dmy[3].length === 2) year += 2000;
  } else {
    return null;
  }

  const date = new Date(Date.UTC(year, month - 1, day));
  const valid = date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
  return valid ? date : null;
}
