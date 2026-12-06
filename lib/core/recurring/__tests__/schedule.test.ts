import { describe, expect, it } from "vitest";
import { dueOccurrences, nextOccurrenceAfter, occurrenceDate } from "@/lib/core/recurring/schedule";

const d = (iso: string) => new Date(`${iso}T00:00:00Z`);
const iso = (date: Date) => date.toISOString().slice(0, 10);

describe("occurrenceDate", () => {
  it("semanal suma 7 días por ocurrencia", () => {
    expect(iso(occurrenceDate(d("2026-12-01"), "WEEKLY", 0))).toBe("2026-12-01");
    expect(iso(occurrenceDate(d("2026-12-01"), "WEEKLY", 5))).toBe("2027-01-05");
  });

  it("mensual conserva el día de inicio: el 31 cae el 28/29 en febrero y vuelve al 31 en marzo", () => {
    const start = d("2027-01-31");
    expect([0, 1, 2, 3].map((n) => iso(occurrenceDate(start, "MONTHLY", n)))).toEqual([
      "2027-01-31",
      "2027-02-28",
      "2027-03-31",
      "2027-04-30",
    ]);
    expect(iso(occurrenceDate(d("2028-01-31"), "MONTHLY", 1))).toBe("2028-02-29"); // bisiesto
  });

  it("trimestral y anual; el 29 de febrero anual cae el 28 los años no bisiestos", () => {
    expect(iso(occurrenceDate(d("2026-11-30"), "QUARTERLY", 1))).toBe("2027-02-28");
    expect(iso(occurrenceDate(d("2026-11-30"), "QUARTERLY", 2))).toBe("2027-05-30");
    expect(iso(occurrenceDate(d("2028-02-29"), "ANNUAL", 1))).toBe("2029-02-28");
    expect(iso(occurrenceDate(d("2028-02-29"), "ANNUAL", 4))).toBe("2032-02-29");
  });
});

describe("nextOccurrenceAfter", () => {
  it("devuelve la primera ocurrencia estrictamente posterior a la fecha dada", () => {
    expect(iso(nextOccurrenceAfter(d("2027-01-31"), "MONTHLY", d("2027-02-28")))).toBe("2027-03-31");
    expect(iso(nextOccurrenceAfter(d("2027-01-31"), "MONTHLY", d("2027-01-15")))).toBe("2027-01-31");
  });
});

describe("dueOccurrences", () => {
  const rule = { startDate: d("2026-10-15"), frequency: "MONTHLY" as const };

  it("devuelve las vencidas desde nextRunDate hasta hoy (inclusive) y la siguiente fecha", () => {
    const result = dueOccurrences({ ...rule, nextRunDate: d("2026-10-15") }, d("2026-12-15"));
    expect(result.dates.map(iso)).toEqual(["2026-10-15", "2026-11-15", "2026-12-15"]);
    expect(iso(result.nextRunDate)).toBe("2027-01-15");
  });

  it("si todavía no toca, no devuelve nada y nextRunDate no cambia", () => {
    const result = dueOccurrences({ ...rule, nextRunDate: d("2027-01-15") }, d("2026-12-20"));
    expect(result.dates).toEqual([]);
    expect(iso(result.nextRunDate)).toBe("2027-01-15");
  });

  it("limita la recuperación de atrasos (una regla olvidada no genera cientos de movimientos)", () => {
    const weekly = { startDate: d("2020-01-01"), frequency: "WEEKLY" as const, nextRunDate: d("2020-01-01") };
    const result = dueOccurrences(weekly, d("2026-12-06"), 12);
    expect(result.dates).toHaveLength(12);
    // Lo que no se generó se salta: la siguiente es posterior a hoy.
    expect(result.nextRunDate.getTime()).toBeGreaterThan(d("2026-12-06").getTime());
    // Se conservan las 12 más recientes, no las más viejas.
    expect(iso(result.dates[11])).toBe("2026-12-02");
  });
});
