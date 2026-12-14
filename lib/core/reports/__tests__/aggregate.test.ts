import { describe, expect, it } from "vitest";
import { aggregateReport, monthsBetween, type ReportMovement } from "@/lib/core/reports/aggregate";
import { toCsv } from "@/lib/core/reports/csv";

const d = (iso: string) => new Date(`${iso}T00:00:00.000Z`);

const movements: ReportMovement[] = [
  { kind: "EXPENSE", date: d("2026-10-05"), amountCents: 10_000, categoryId: "food", categoryName: "Comida", accountName: "Banco", description: "Super" },
  { kind: "EXPENSE", date: d("2026-12-01"), amountCents: 30_000, categoryId: "home", categoryName: "Vivienda", accountName: "Banco", description: "Arriendo" },
  { kind: "EXPENSE", date: d("2026-12-03"), amountCents: 10_000, categoryId: "food", categoryName: "Comida", accountName: "Caja", description: "Feria" },
  { kind: "INCOME", date: d("2026-12-02"), amountCents: 100_000, categoryId: "salary", categoryName: "Sueldo", accountName: "Banco", description: "Nómina" },
];

describe("monthsBetween", () => {
  it("incluye todos los meses del rango, también los vacíos y al cruzar de año", () => {
    expect(monthsBetween(d("2026-11-15"), d("2027-02-01"))).toEqual(["2026-11", "2026-12", "2027-01", "2027-02"]);
  });
});

describe("aggregateReport", () => {
  const report = aggregateReport(movements, d("2026-10-01"), d("2026-12-31"));

  it("totales: ingreso, gasto y neto", () => {
    expect(report.totals).toEqual({ incomeCents: 100_000, expenseCents: 50_000, netCents: 50_000, count: 4 });
  });

  it("por categoría, de mayor a menor dentro de cada tipo, con su porcentaje del total de ese tipo", () => {
    expect(report.byCategory.map((c) => [c.kind, c.name, c.cents, Math.round(c.share)])).toEqual([
      ["EXPENSE", "Vivienda", 30_000, 60],
      ["EXPENSE", "Comida", 20_000, 40],
      ["INCOME", "Sueldo", 100_000, 100],
    ]);
  });

  it("evolución mensual con los meses sin movimientos en cero", () => {
    expect(report.monthly).toEqual([
      { month: "2026-10", incomeCents: 0, expenseCents: 10_000, netCents: -10_000 },
      { month: "2026-11", incomeCents: 0, expenseCents: 0, netCents: 0 },
      { month: "2026-12", incomeCents: 100_000, expenseCents: 40_000, netCents: 60_000 },
    ]);
  });

  it("sin movimientos: todo en cero, sin divisiones por cero", () => {
    const empty = aggregateReport([], d("2026-12-01"), d("2026-12-31"));
    expect(empty.totals).toEqual({ incomeCents: 0, expenseCents: 0, netCents: 0, count: 0 });
    expect(empty.byCategory).toEqual([]);
    expect(empty.monthly).toEqual([{ month: "2026-12", incomeCents: 0, expenseCents: 0, netCents: 0 }]);
  });
});

describe("toCsv", () => {
  it("escapa comillas, separadores y saltos de línea; usa CRLF", () => {
    expect(toCsv([["a", 'di "hola"', "x,y", "l1\nl2"]])).toBe('a,"di ""hola""","x,y","l1\nl2"\r\n');
  });

  it("neutraliza fórmulas en texto (inyección CSV) pero deja los números negativos como números", () => {
    expect(toCsv([["=HYPERLINK(1)", "+1", "@SUM", "-cmd", -12.5, "\tx"]])).toBe("'=HYPERLINK(1),'+1,'@SUM,'-cmd,-12.5,'\tx\r\n");
  });
});
