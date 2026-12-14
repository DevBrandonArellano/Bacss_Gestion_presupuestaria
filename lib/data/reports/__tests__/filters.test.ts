import { describe, expect, it } from "vitest";
import { parseReportFilters, reportQuery } from "@/lib/data/reports/filters";

const today = new Date("2026-12-06T00:00:00.000Z");
const uuid = "0f8fad5b-d9cb-469f-a165-70867728950e";

describe("parseReportFilters", () => {
  it("por defecto: del primer día de hace 5 meses hasta hoy, sin filtros", () => {
    const f = parseReportFilters({}, today);
    expect([f.fromIso, f.toIso, f.accountId, f.categoryId, f.notice]).toEqual(["2026-07-01", "2026-12-06", null, null, null]);
  });

  it("respeta fechas y ids válidos y arma la query de exportación", () => {
    const f = parseReportFilters({ desde: "2026-01-01", hasta: "2026-03-31", cuenta: uuid, categoria: "no-es-un-id" }, today);
    expect([f.fromIso, f.toIso, f.accountId, f.categoryId]).toEqual(["2026-01-01", "2026-03-31", uuid, null]);
    expect(reportQuery(f)).toBe(`desde=2026-01-01&hasta=2026-03-31&cuenta=${uuid}`);
  });

  it("corrige y avisa: fecha inválida, rango invertido, rango de más de 5 años", () => {
    expect(parseReportFilters({ desde: "2026-02-31" }, today).notice).toMatch(/no era válida/);
    const swapped = parseReportFilters({ desde: "2026-05-01", hasta: "2026-04-01" }, today);
    expect([swapped.fromIso, swapped.toIso]).toEqual(["2026-04-01", "2026-05-01"]);
    expect(swapped.notice).toMatch(/intercambiaron/);
    const long = parseReportFilters({ desde: "2010-01-01", hasta: "2026-12-01" }, today);
    expect(long.notice).toMatch(/5 años/);
    expect(long.from.getUTCFullYear()).toBe(2021);
  });
});
