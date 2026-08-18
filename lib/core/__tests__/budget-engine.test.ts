import { describe, expect, it } from "vitest";
import {
  computeCategoryStatus,
  computeDailyAllowance,
  computePercentTimeElapsed,
  computeSpendingVelocity,
  computeVariance,
  projectClosingSpend,
  validateAllocations,
} from "@/lib/core/budget-engine";
import { toCents } from "@/lib/core/money";

describe("computeCategoryStatus", () => {
  it("caso de la sección 16: $500 presupuestado, $325 gastado", () => {
    const result = computeCategoryStatus({
      budgeted: toCents(500),
      spent: toCents(325),
    });

    expect(result.available).toBe(toCents(175));
    expect(result.percentUsed).toBeCloseTo(65);
  });

  it("caso de la sección 22: disponible real considera lo comprometido", () => {
    const result = computeCategoryStatus({
      budgeted: toCents(3000),
      spent: toCents(1500),
      committed: toCents(700),
    });

    expect(result.availableReal).toBe(toCents(800));
  });

  it.each([
    [0, 0, "NORMAL"],
    [69, 100, "NORMAL"],
    [70, 100, "ATTENTION"],
    [85, 100, "RISK"],
    [100, 100, "EXCEEDED"],
    [120, 100, "EXCEEDED"],
  ] as const)(
    "gastado=%i sobre presupuestado=%i → estado %s",
    (spent, budgeted, expectedStatus) => {
      const result = computeCategoryStatus({ budgeted, spent });
      expect(result.status).toBe(expectedStatus);
    },
  );

  it("presupuesto en 0 sin gasto: normal, no divide por cero", () => {
    const result = computeCategoryStatus({ budgeted: 0, spent: 0 });
    expect(result.percentUsed).toBe(0);
    expect(result.status).toBe("NORMAL");
  });

  it("presupuesto en 0 con gasto: se considera excedido", () => {
    const result = computeCategoryStatus({ budgeted: 0, spent: toCents(50) });
    expect(result.percentUsed).toBe(Infinity);
    expect(result.status).toBe("EXCEEDED");
  });

  it("permite umbrales configurables (nunca hardcodeados)", () => {
    const result = computeCategoryStatus(
      { budgeted: 100, spent: 50 },
      { attention: 40, risk: 60, exceeded: 90 },
    );
    expect(result.status).toBe("ATTENTION");
  });
});

describe("projectClosingSpend", () => {
  it("caso de la sección 19: $350 gastados en el día 15 de 30 → proyección $700", () => {
    const projected = projectClosingSpend({
      spent: toCents(350),
      elapsedDays: 15,
      totalDays: 30,
    });

    expect(projected).toBe(toCents(700));
  });

  it("suma los gastos comprometidos conocidos a la proyección", () => {
    const projected = projectClosingSpend({
      spent: toCents(350),
      committed: toCents(100),
      elapsedDays: 15,
      totalDays: 30,
    });

    expect(projected).toBe(toCents(800));
  });

  it("primer día del período (elapsedDays=0): no extrapola, usa spent+committed", () => {
    const projected = projectClosingSpend({
      spent: 0,
      committed: toCents(840),
      elapsedDays: 0,
      totalDays: 30,
    });

    expect(projected).toBe(toCents(840));
  });

  it("funciona con meses de pocos días (28 días, ej. febrero)", () => {
    const projected = projectClosingSpend({
      spent: toCents(280),
      elapsedDays: 14,
      totalDays: 28,
    });

    expect(projected).toBe(toCents(560));
  });

  it("clampa elapsedDays si excede totalDays (período ya cerrado)", () => {
    const projected = projectClosingSpend({
      spent: toCents(600),
      elapsedDays: 45,
      totalDays: 30,
    });

    expect(projected).toBe(toCents(600));
  });

  it("rechaza totalDays <= 0", () => {
    expect(() =>
      projectClosingSpend({ spent: 0, elapsedDays: 0, totalDays: 0 }),
    ).toThrow();
  });
});

describe("computeVariance", () => {
  it("caso de la sección 64: presupuesto $10.000 vs real $11.500", () => {
    const variance = computeVariance(toCents(10000), toCents(11500));
    expect(variance.absolute).toBe(toCents(1500));
    expect(variance.percentage).toBeCloseTo(15);
  });

  it("variance negativa cuando el gasto real es menor al presupuesto", () => {
    const variance = computeVariance(toCents(1000), toCents(800));
    expect(variance.absolute).toBe(toCents(-200));
    expect(variance.percentage).toBeCloseTo(-20);
  });
});

describe("computeDailyAllowance", () => {
  it("disponible real / días restantes", () => {
    expect(computeDailyAllowance(toCents(795), 15)).toBe(toCents(53));
  });

  it("retorna null cuando no quedan días (último día del período)", () => {
    expect(computeDailyAllowance(toCents(100), 0)).toBeNull();
  });
});

describe("computePercentTimeElapsed / computeSpendingVelocity", () => {
  it("caso de la sección 107: 80% usado vs 50% del tiempo → desviación de 30", () => {
    const percentTimeElapsed = computePercentTimeElapsed(15, 30);
    expect(percentTimeElapsed).toBeCloseTo(50);
    expect(computeSpendingVelocity(80, percentTimeElapsed)).toBeCloseTo(30);
  });

  it("rechaza totalDays <= 0", () => {
    expect(() => computePercentTimeElapsed(1, 0)).toThrow();
  });
});

describe("validateAllocations", () => {
  it("caso de la sección 4: $5.300 asignado sobre $5.000 → excede por $300", () => {
    const result = validateAllocations({
      totalBudget: toCents(5000),
      allocations: [toCents(1000), toCents(4300)],
    });

    expect(result.totalAllocated).toBe(toCents(5300));
    expect(result.excess).toBe(toCents(300));
    expect(result.isValid).toBe(false);
  });

  it("es válido si la suma no excede el presupuesto global", () => {
    const result = validateAllocations({
      totalBudget: toCents(5000),
      allocations: [toCents(2000), toCents(3000)],
    });

    expect(result.excess).toBe(0);
    expect(result.isValid).toBe(true);
  });

  it("permite exceder el total si allowFlexible está activo", () => {
    const result = validateAllocations({
      totalBudget: toCents(5000),
      allocations: [toCents(6000)],
      allowFlexible: true,
    });

    expect(result.excess).toBe(toCents(1000));
    expect(result.isValid).toBe(true);
  });
});
