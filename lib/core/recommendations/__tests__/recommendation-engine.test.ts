import { describe, expect, it } from "vitest";
import { computeCategoryStatus } from "@/lib/core/budget-engine";
import { toCents } from "@/lib/core/money";
import {
  detectReallocationOpportunities,
  evaluateCategoryRecommendations,
  type CategoryRecommendationInput,
} from "@/lib/core/recommendations/recommendation-engine";

function withStatus({
  budgeted,
  spent,
  ...overrides
}: Partial<CategoryRecommendationInput> & { budgeted: number; spent: number }): CategoryRecommendationInput {
  return {
    categoryId: "cat-1",
    categoryName: "Alimentación",
    status: computeCategoryStatus({ budgeted, spent }),
    remainingDays: 10,
    ...overrides,
  };
}

describe("evaluateCategoryRecommendations", () => {
  it("no genera recomendaciones para una categoría en estado NORMAL sin historial", () => {
    const recs = evaluateCategoryRecommendations(
      withStatus({ budgeted: toCents(500), spent: toCents(200) }),
    );
    expect(recs).toHaveLength(0);
  });

  it("detecta riesgo de sobrepresupuesto (RISK/EXCEEDED) con explicación histórica", () => {
    const recs = evaluateCategoryRecommendations(
      withStatus({ budgeted: toCents(500), spent: toCents(440), historicalAveragePercentUsed: 60 }),
    );
    const overbudget = recs.find((r) => r.type === "OVERBUDGET_RISK");
    expect(overbudget).toBeDefined();
    expect(overbudget?.priority).toBe("HIGH");
    expect(overbudget?.why).toContain("60%");
  });

  it("marca CRITICAL cuando la categoría ya excedió su presupuesto", () => {
    const recs = evaluateCategoryRecommendations(
      withStatus({ budgeted: toCents(500), spent: toCents(550) }),
    );
    expect(recs.find((r) => r.type === "OVERBUDGET_RISK")?.priority).toBe("CRITICAL");
  });

  it("detecta bajo uso sostenido solo cuando hay historial que también es bajo", () => {
    const bajoUsoSostenido = evaluateCategoryRecommendations(
      withStatus({ budgeted: toCents(500), spent: toCents(100), historicalAveragePercentUsed: 25 }),
    );
    expect(bajoUsoSostenido.find((r) => r.type === "LOW_USAGE")).toBeDefined();

    const sinHistorial = evaluateCategoryRecommendations(
      withStatus({ budgeted: toCents(500), spent: toCents(100) }),
    );
    expect(sinHistorial.find((r) => r.type === "LOW_USAGE")).toBeUndefined();
  });

  it("detecta gasto acelerado cuando la desviación supera el umbral configurado", () => {
    const recs = evaluateCategoryRecommendations(
      withStatus({ budgeted: toCents(500), spent: toCents(375), historicalAveragePercentUsed: 50 }),
    );
    expect(recs.find((r) => r.type === "ACCELERATED_SPENDING")).toBeDefined();
  });

  it("no detecta gasto acelerado si la desviación está dentro del umbral", () => {
    const recs = evaluateCategoryRecommendations(
      withStatus({ budgeted: toCents(500), spent: toCents(300), historicalAveragePercentUsed: 50 }),
    );
    expect(recs.find((r) => r.type === "ACCELERATED_SPENDING")).toBeUndefined();
  });

  it("nunca genera una recomendación con texto de asesoría financiera prohibido", () => {
    const recs = evaluateCategoryRecommendations(
      withStatus({ budgeted: toCents(500), spent: toCents(550), historicalAveragePercentUsed: 40 }),
    );
    for (const rec of recs) {
      expect(rec.suggestion).not.toMatch(/invierte|compra acciones|criptomoneda/i);
    }
  });
});

describe("detectReallocationOpportunities", () => {
  it("sugiere un monto acotado entre lo que falta y lo disponible del donante", () => {
    const risky = withStatus({
      categoryId: "alimentacion",
      categoryName: "Alimentación",
      budgeted: toCents(500),
      spent: toCents(450), // 90% → RISK
    });
    const donor = withStatus({
      categoryId: "entretenimiento",
      categoryName: "Entretenimiento",
      budgeted: toCents(700),
      spent: toCents(200), // ~28.5% → NORMAL, disponible $500
    });

    const recs = detectReallocationOpportunities([risky, donor]);

    expect(recs).toHaveLength(1);
    expect(recs[0].type).toBe("REALLOCATION_OPPORTUNITY");
    expect(recs[0].relatedCategoryIds).toEqual(["alimentacion", "entretenimiento"]);
    expect(recs[0].suggestion).toContain("Entretenimiento");
    expect(recs[0].suggestion).toContain("Alimentación");
    // 450 / (500 + X) < 85% ⇒ X > 29.41… ⇒ $29.42 (no "450 − 85% × 500 = $25",
    // que ignora que mover dinero también sube lo asignado).
    expect(recs[0].suggestion).toContain("$29.42");
    expect(recs[0].why).toContain("$500.00");
  });

  it("no sugiere nada si no hay categorías donantes disponibles", () => {
    const risky = withStatus({ budgeted: toCents(500), spent: toCents(480) });
    const recs = detectReallocationOpportunities([risky]);
    expect(recs).toHaveLength(0);
  });

  it("no sugiere nada si ninguna categoría está en riesgo", () => {
    const a = withStatus({ categoryId: "a", budgeted: toCents(500), spent: toCents(200) });
    const b = withStatus({ categoryId: "b", budgeted: toCents(500), spent: toCents(100) });
    expect(detectReallocationOpportunities([a, b])).toHaveLength(0);
  });

  it("incluye reallocation con los allocationId y el monto en centavos cuando se conocen", () => {
    const risky = withStatus({
      categoryId: "alimentacion",
      allocationId: "alloc-alimentacion",
      budgeted: toCents(500),
      spent: toCents(450),
    });
    const donor = withStatus({
      categoryId: "entretenimiento",
      allocationId: "alloc-entretenimiento",
      budgeted: toCents(700),
      spent: toCents(200),
    });

    const [rec] = detectReallocationOpportunities([risky, donor]);

    expect(rec.reallocation).toEqual({
      fromAllocationId: "alloc-entretenimiento",
      toAllocationId: "alloc-alimentacion",
      amountCents: toCents(29.42),
    });
  });

  it("omite reallocation cuando falta el allocationId de alguna de las dos categorías", () => {
    const risky = withStatus({ categoryId: "alimentacion", budgeted: toCents(500), spent: toCents(450) });
    const donor = withStatus({
      categoryId: "entretenimiento",
      allocationId: "alloc-entretenimiento",
      budgeted: toCents(700),
      spent: toCents(200),
    });

    const [rec] = detectReallocationOpportunities([risky, donor]);

    expect(rec.reallocation).toBeUndefined();
  });
  it("el monto sugerido saca a la categoría de RISK en un solo paso", () => {
    const risky = withStatus({ categoryId: "alimentacion", allocationId: "alloc-a", budgeted: toCents(100), spent: toCents(90) });
    const donor = withStatus({ categoryId: "transporte", allocationId: "alloc-t", budgeted: toCents(200), spent: toCents(20) });

    const [rec] = detectReallocationOpportunities([risky, donor]);
    const amount = rec.reallocation!.amountCents;

    // 90 / (100 + X) < 85% ⇒ X > 5.88… ⇒ $5.89 (con $5.00 quedaba en 85.7%, aún RISK).
    expect(rec.suggestion).toContain("$5.89");
    const after = computeCategoryStatus({ budgeted: toCents(100) + amount, spent: toCents(90) });
    expect(after.status).not.toBe("RISK");
    expect(after.status).not.toBe("EXCEEDED");
    // Y es el mínimo: un centavo menos la dejaría en RISK.
    const oneLess = computeCategoryStatus({ budgeted: toCents(100) + amount - 1, spent: toCents(90) });
    expect(oneLess.status).toBe("RISK");
  });

  it("no sugiere quitarle a la donante tanto que ella misma entre en RISK", () => {
    // La categoría en riesgo necesitaría $58.83; la donante (60/100) solo puede
    // ceder hasta quedar por debajo del 85%: 60 / (100 − X) < 85% ⇒ X ≤ $29.41.
    const risky = withStatus({ categoryId: "alimentacion", allocationId: "alloc-a", budgeted: toCents(1000), spent: toCents(900) });
    const donor = withStatus({ categoryId: "transporte", allocationId: "alloc-t", budgeted: toCents(100), spent: toCents(60) });

    const [rec] = detectReallocationOpportunities([risky, donor]);
    const amount = rec.reallocation!.amountCents;

    expect(rec.suggestion).toContain("$29.41");
    const donorAfter = computeCategoryStatus({ budgeted: toCents(100) - amount, spent: toCents(60) });
    expect(donorAfter.status).not.toBe("RISK");
    expect(donorAfter.status).not.toBe("EXCEEDED");
  });

  it("respeta umbrales personalizados en ambos lados", () => {
    const risky = withStatus({ categoryId: "a", budgeted: toCents(100), spent: toCents(90) });
    const donor = withStatus({ categoryId: "b", budgeted: toCents(200), spent: toCents(20) });

    // Con risk: 80 ⇒ 90 / (100 + X) < 80% ⇒ X > 12.5 ⇒ $12.51.
    const [rec] = detectReallocationOpportunities([risky, donor], { risk: 80 });

    expect(rec.reallocation).toBeUndefined();
    expect(rec.suggestion).toContain("$12.51");
  });
});
