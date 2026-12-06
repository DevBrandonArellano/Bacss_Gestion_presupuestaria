import { describe, expect, it } from "vitest";
import { formatDate, formatMoney, formatMoneyShort } from "@/lib/format";

describe("formatMoney", () => {
  it("usa separador de miles y siempre 2 decimales", () => {
    expect(formatMoney(1234.5)).toBe("$1,234.50");
    expect(formatMoney(0)).toBe("$0.00");
  });

  it("pone el signo negativo antes del símbolo (saldos sobregirados o deuda)", () => {
    expect(formatMoney(-300)).toBe("-$300.00");
    expect(formatMoney(-0.001)).toBe("$0.00");
  });
});

describe("formatMoneyShort", () => {
  it("redondea a entero para ejes de gráficos", () => {
    expect(formatMoneyShort(1234.56)).toBe("$1,235");
    expect(formatMoneyShort(-1234.56)).toBe("-$1,235");
  });
});

describe("formatDate", () => {
  it("muestra la fecha date-only en UTC (no un día antes en America/*)", () => {
    expect(formatDate(new Date("2026-12-01T00:00:00Z"))).toBe("01/12/2026");
  });
});
