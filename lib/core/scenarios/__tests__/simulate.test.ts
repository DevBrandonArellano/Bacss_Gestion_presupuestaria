import { describe, expect, it } from "vitest";
import { computeCategoryStatus, projectClosingSpend } from "@/lib/core/budget-engine";
import { EMPTY_ADJUSTMENTS, simulateScenario, type ScenarioBase } from "@/lib/core/scenarios/simulate";

const base: ScenarioBase = {
  incomeCents: 300_000,
  elapsedDays: 15,
  totalDays: 30,
  remainingDays: 15,
  categories: [
    { categoryId: "food", name: "Comida", budgetedCents: 60_000, spentCents: 52_000 },
    { categoryId: "fun", name: "Ocio", budgetedCents: 20_000, spentCents: 5_000 },
  ],
};

describe("simulateScenario", () => {
  it("sin ajustes reproduce exactamente al motor de presupuesto (estado y proyección)", () => {
    const result = simulateScenario(base, EMPTY_ADJUSTMENTS);
    for (const [index, category] of base.categories.entries()) {
      const expected = computeCategoryStatus({ budgeted: category.budgetedCents, spent: category.spentCents });
      const row = result.categories[index];
      expect(row.scenario.status).toBe(expected.status);
      expect(row.scenario.percentUsed).toBeCloseTo(expected.percentUsed);
      expect(row.scenario.projectedCents).toBe(projectClosingSpend({ spent: category.spentCents, elapsedDays: 15, totalDays: 30 }));
      expect(row.scenario).toEqual(row.base);
    }
    expect(result.totals.scenario).toEqual(result.totals.base);
  });

  it("recortar un presupuesto y agregar un gasto extra cambia el estado (Comida pasa a Excedido) y genera alertas", () => {
    const result = simulateScenario(base, {
      incomeDeltaCents: 0,
      categories: { food: { budgetPercent: -20, extraSpendCents: 10_000 } },
    });
    const food = result.categories[0];
    expect(food.scenario.budgetedCents).toBe(48_000);
    expect(food.scenario.spentCents).toBe(62_000);
    expect(food.base.status).toBe("RISK");
    expect(food.scenario.status).toBe("EXCEEDED");
    expect(food.alerts.map((a) => a.type)).toContain("THRESHOLD");
    expect(food.alerts.find((a) => a.type === "THRESHOLD")?.severity).toBe("CRITICAL");
    // Ocio no se tocó.
    expect(result.categories[1].scenario).toEqual(result.categories[1].base);
  });

  it("los totales reflejan ingreso nuevo, presupuesto y gasto proyectado; el saldo proyectado es ingreso − gasto proyectado", () => {
    const result = simulateScenario(base, {
      incomeDeltaCents: 50_000,
      categories: { fun: { budgetPercent: 50, extraSpendCents: 0 } },
    });
    expect(result.totals.base).toEqual({
      incomeCents: 300_000,
      budgetedCents: 80_000,
      spentCents: 57_000,
      projectedCents: 114_000,
      projectedBalanceCents: 186_000,
    });
    expect(result.totals.scenario).toEqual({
      incomeCents: 350_000,
      budgetedCents: 90_000,
      spentCents: 57_000,
      projectedCents: 114_000,
      projectedBalanceCents: 236_000,
    });
  });

  it("un recorte de más del 100 % deja el presupuesto en 0, nunca negativo; ignora categorías que no existen", () => {
    const result = simulateScenario(base, {
      incomeDeltaCents: 0,
      categories: { fun: { budgetPercent: -150, extraSpendCents: 0 }, ghost: { budgetPercent: 10, extraSpendCents: 999 } },
    });
    expect(result.categories[1].scenario.budgetedCents).toBe(0);
    expect(result.categories[1].scenario.status).toBe("EXCEEDED");
    expect(result.categories).toHaveLength(2);
  });
});
