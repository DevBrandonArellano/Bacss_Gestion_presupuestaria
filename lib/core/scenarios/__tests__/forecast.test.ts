import { describe, expect, it } from "vitest";
import { EMPTY_ADJUSTMENTS } from "@/lib/core/scenarios/simulate";
import { forecast, FORECAST_HORIZONS, type ForecastBase } from "@/lib/core/scenarios/forecast";

const d = (iso: string) => new Date(`${iso}T00:00:00Z`);
const today = d("2026-12-06");

function base(overrides: Partial<ForecastBase> = {}): ForecastBase {
  return {
    today,
    startBalanceCents: 100_000,
    recurring: [],
    pending: [],
    variable: { historyDays: 90, incomeCents: 0, expenseByCategory: {} },
    goals: [],
    ...overrides,
  };
}

describe("forecast", () => {
  it("ofrece horizontes de 3, 6, 9 y 12 meses; sin movimientos el saldo no cambia", () => {
    expect(FORECAST_HORIZONS).toEqual([3, 6, 9, 12]);
    for (const horizon of FORECAST_HORIZONS) {
      const result = forecast(base(), EMPTY_ADJUSTMENTS, horizon);
      expect(result.months).toHaveLength(horizon);
      expect(result.months.every((m) => m.balanceCents === 100_000 && m.netCents === 0)).toBe(true);
      expect(result.totals.endBalanceCents).toBe(100_000);
    }
  });

  it("los meses son ventanas de un mes desde hoy, contiguas", () => {
    const { months } = forecast(base(), EMPTY_ADJUSTMENTS, 3);
    expect(months.map((m) => [m.start.toISOString().slice(0, 10), m.end.toISOString().slice(0, 10)])).toEqual([
      ["2026-12-06", "2027-01-05"],
      ["2027-01-06", "2027-02-05"],
      ["2027-02-06", "2027-03-05"],
    ]);
  });

  it("recurrentes: cada ocurrencia cae en su mes según su frecuencia (mensual, semanal, anual)", () => {
    const result = forecast(
      base({
        recurring: [
          { type: "EXPENSE", amountCents: 50_000, frequency: "MONTHLY", startDate: d("2026-01-30"), nextRunDate: d("2026-12-30"), categoryId: "renta" },
          { type: "INCOME", amountCents: 10_000, frequency: "WEEKLY", startDate: d("2026-12-07"), nextRunDate: d("2026-12-07"), categoryId: null },
          { type: "EXPENSE", amountCents: 120_000, frequency: "ANNUAL", startDate: d("2026-02-15"), nextRunDate: d("2027-02-15"), categoryId: "seguro" },
        ],
      }),
      EMPTY_ADJUSTMENTS,
      3,
    );
    // Renta: 30 dic, 30 ene, 28 feb (fin de mes). Semanal desde el 7 dic: 5, 4 y 4 lunes por ventana.
    expect(result.months.map((m) => m.recurringExpenseCents)).toEqual([50_000, 50_000, 50_000 + 120_000]);
    expect(result.months.map((m) => m.recurringIncomeCents)).toEqual([50_000, 40_000, 40_000]);
  });

  it("una regla no genera nada antes de su próxima fecha (una ocurrencia ya registrada no se repite)", () => {
    const result = forecast(
      base({ recurring: [{ type: "EXPENSE", amountCents: 1_000, frequency: "MONTHLY", startDate: d("2026-06-06"), nextRunDate: d("2027-01-06"), categoryId: null }] }),
      EMPTY_ADJUSTMENTS,
      3,
    );
    expect(result.months.map((m) => m.recurringExpenseCents)).toEqual([0, 1_000, 1_000]);
  });

  it("las ocurrencias pendientes de confirmar cuentan en el primer mes", () => {
    const result = forecast(base({ pending: [{ type: "EXPENSE", amountCents: 7_000 }, { type: "INCOME", amountCents: 2_000 }] }), EMPTY_ADJUSTMENTS, 3);
    expect(result.months[0]).toMatchObject({ recurringExpenseCents: 7_000, recurringIncomeCents: 2_000 });
    expect(result.months[1]).toMatchObject({ recurringExpenseCents: 0, recurringIncomeCents: 0 });
  });

  it("variable: promedio mensual del historial; con menos de un mes de historia no se extrapola", () => {
    const ninety = forecast(base({ variable: { historyDays: 90, incomeCents: 60_000, expenseByCategory: { comida: 90_000 } } }), EMPTY_ADJUSTMENTS, 3);
    expect(ninety.months[0]).toMatchObject({ variableIncomeCents: 20_000, variableExpenseCents: 30_000, netCents: -10_000 });
    expect(ninety.months.map((m) => m.balanceCents)).toEqual([90_000, 80_000, 70_000]);

    const tenDays = forecast(base({ variable: { historyDays: 10, incomeCents: 0, expenseByCategory: { comida: 10_000 } } }), EMPTY_ADJUSTMENTS, 3);
    expect(tenDays.months[0].variableExpenseCents).toBe(10_000);
  });

  it("ajustes: el % por categoría escala su gasto variable cada mes; el ingreso adicional se repite; el gasto extra es solo el primer mes", () => {
    const result = forecast(
      base({
        variable: { historyDays: 90, incomeCents: 0, expenseByCategory: { comida: 90_000, ocio: 30_000 } },
        recurring: [{ type: "EXPENSE", amountCents: 50_000, frequency: "MONTHLY", startDate: d("2026-12-20"), nextRunDate: d("2026-12-20"), categoryId: "comida" }],
      }),
      { incomeDeltaCents: 5_000, categories: { comida: { budgetPercent: -50, extraSpendCents: 20_000 }, ocio: { budgetPercent: -200, extraSpendCents: 0 } } },
      3,
    );
    // comida variable 30.000 → 15.000; ocio nunca baja de 0; renta fija sin ajuste.
    expect(result.months.map((m) => m.variableExpenseCents)).toEqual([15_000 + 20_000, 15_000, 15_000]);
    expect(result.months.map((m) => m.recurringExpenseCents)).toEqual([50_000, 50_000, 50_000]);
    expect(result.months.map((m) => m.incomeCents)).toEqual([5_000, 5_000, 5_000]);
  });

  it("marca el saldo más bajo y el primer mes en negativo", () => {
    const result = forecast(base({ startBalanceCents: 25_000, variable: { historyDays: 30, incomeCents: 0, expenseByCategory: { a: 10_000 } } }), EMPTY_ADJUSTMENTS, 6);
    expect(result.months.map((m) => m.balanceCents)).toEqual([15_000, 5_000, -5_000, -15_000, -25_000, -35_000]);
    expect(result.firstNegativeMonth).toBe(3);
    expect(result.lowest).toEqual({ balanceCents: -35_000, month: 6 });
    expect(forecast(base(), EMPTY_ADJUSTMENTS, 3).firstNegativeMonth).toBeNull();
  });

  it("metas: meses para llegar con el excedente promedio y si se llega a la fecha", () => {
    const result = forecast(
      base({
        variable: { historyDays: 30, incomeCents: 30_000, expenseByCategory: { a: 10_000 } }, // excedente 20.000/mes
        goals: [
          { id: "g1", name: "Viaje", remainingCents: 50_000, targetDate: d("2027-06-01") }, // 3 meses; quedan 6
          { id: "g2", name: "Auto", remainingCents: 500_000, targetDate: d("2027-03-01") }, // 25 meses; quedan 3
          { id: "g3", name: "Fondo", remainingCents: 0, targetDate: null },
        ],
      }),
      EMPTY_ADJUSTMENTS,
      12,
    );
    expect(result.monthlyNetAverageCents).toBe(20_000);
    expect(result.goals).toEqual([
      { id: "g1", name: "Viaje", remainingCents: 50_000, monthsToReach: 3, monthsLeft: 6, onTime: true, withinHorizon: true },
      { id: "g2", name: "Auto", remainingCents: 500_000, monthsToReach: 25, monthsLeft: 3, onTime: false, withinHorizon: false },
      { id: "g3", name: "Fondo", remainingCents: 0, monthsToReach: 0, monthsLeft: null, onTime: null, withinHorizon: true },
    ]);
  });

  it("metas: sin excedente no hay fecha estimada", () => {
    const result = forecast(
      base({ variable: { historyDays: 30, incomeCents: 0, expenseByCategory: { a: 1_000 } }, goals: [{ id: "g", name: "X", remainingCents: 1_000, targetDate: d("2027-01-01") }] }),
      EMPTY_ADJUSTMENTS,
      3,
    );
    expect(result.goals[0]).toMatchObject({ monthsToReach: null, onTime: false, withinHorizon: false });
  });
});
