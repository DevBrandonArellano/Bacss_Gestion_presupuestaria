import { describe, expect, it } from "vitest";
import type { DashboardCategorySummary, DashboardSummary } from "@/lib/data/repositories/dashboard-repository";
import { computeBudgetAlerts, computeBudgetRecommendations } from "@/lib/data/repositories/insights-repository";

function category(overrides: Partial<DashboardCategorySummary> & { categoryId: string }): DashboardCategorySummary {
  return {
    categoryName: overrides.categoryId,
    allocationId: `alloc-${overrides.categoryId}`,
    budgeted: 500,
    spent: 0,
    available: 500,
    percentUsed: 0,
    status: "NORMAL",
    ...overrides,
  };
}

function summary(overrides: Partial<DashboardSummary> & { categories: DashboardCategorySummary[] }): DashboardSummary {
  return {
    budget: { id: "budget-1", name: "Mes actual", startDate: new Date("2026-08-01"), endDate: new Date("2026-08-31") },
    totalIncome: 0,
    totalBudgeted: 0,
    totalSpent: 0,
    totalAvailable: 0,
    percentBudgetUsed: 0,
    riskiestCategory: null,
    mostSavedCategory: null,
    elapsedDays: 15,
    totalDays: 30,
    remainingDays: 15,
    ...overrides,
  };
}

describe("computeBudgetAlerts", () => {
  it("devuelve un arreglo vacío si no hay presupuesto activo", () => {
    expect(computeBudgetAlerts(summary({ budget: null, categories: [] }))).toEqual([]);
  });

  it("genera alertas THRESHOLD y PROJECTION para una categoría que excedió su presupuesto, con el categoryId adjunto", () => {
    const alerts = computeBudgetAlerts(
      summary({
        categories: [category({ categoryId: "alimentacion", budgeted: 500, spent: 550, percentUsed: 110, status: "EXCEEDED" })],
      }),
    );

    const threshold = alerts.find((a) => a.type === "THRESHOLD");
    expect(threshold).toBeDefined();
    expect(threshold?.categoryId).toBe("alimentacion");
    expect(threshold?.severity).toBe("CRITICAL");

    const projection = alerts.find((a) => a.type === "PROJECTION");
    expect(projection).toBeDefined();
    expect(projection?.categoryId).toBe("alimentacion");
  });

  it("no genera alertas para una categoría NORMAL a mitad de período", () => {
    const alerts = computeBudgetAlerts(
      summary({
        categories: [category({ categoryId: "alimentacion", budgeted: 500, spent: 200, percentUsed: 40, status: "NORMAL" })],
      }),
    );
    expect(alerts).toEqual([]);
  });
});

describe("computeBudgetRecommendations", () => {
  it("devuelve un arreglo vacío si no hay presupuesto activo", () => {
    expect(computeBudgetRecommendations(summary({ budget: null, categories: [] }))).toEqual([]);
  });

  it("incluye REALLOCATION_OPPORTUNITY con el allocationId de la categoría en riesgo y de la donante", () => {
    const recs = computeBudgetRecommendations(
      summary({
        categories: [
          category({
            categoryId: "alimentacion",
            allocationId: "alloc-alimentacion",
            budgeted: 500,
            spent: 450,
            percentUsed: 90,
            status: "RISK",
          }),
          category({
            categoryId: "entretenimiento",
            allocationId: "alloc-entretenimiento",
            budgeted: 700,
            spent: 200,
            percentUsed: 28.5,
            status: "NORMAL",
            available: 500,
          }),
        ],
      }),
    );

    const reallocation = recs.find((r) => r.type === "REALLOCATION_OPPORTUNITY");
    expect(reallocation?.reallocation).toEqual({
      fromAllocationId: "alloc-entretenimiento",
      toAllocationId: "alloc-alimentacion",
      // Mínimo que deja a Alimentación bajo el 85%: 450 / (500 + X) < 0.85 ⇒ $29.42.
      amountCents: 2942,
    });
  });
});
