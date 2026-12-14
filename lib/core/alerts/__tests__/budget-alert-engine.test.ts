import { describe, expect, it } from "vitest";
import { computeCategoryStatus } from "@/lib/core/budget-engine";
import { toCents } from "@/lib/core/money";
import {
  evaluateCategoryAlerts,
  shouldNotify,
  type CategoryAlertContext,
} from "@/lib/core/alerts/budget-alert-engine";

function context(overrides: Partial<CategoryAlertContext> = {}): CategoryAlertContext {
  const status = computeCategoryStatus({ budgeted: toCents(500), spent: toCents(410) });
  return {
    categoryName: "Alimentación",
    status,
    projectedClosingSpend: toCents(500),
    percentTimeElapsed: 60,
    remainingDays: 12,
    ...overrides,
  };
}

describe("evaluateCategoryAlerts", () => {
  it("no genera alertas en estado NORMAL sin desviaciones", () => {
    const status = computeCategoryStatus({ budgeted: toCents(500), spent: toCents(200) });
    const alerts = evaluateCategoryAlerts(
      context({ status, projectedClosingSpend: toCents(480), percentTimeElapsed: 40 }),
    );
    expect(alerts).toHaveLength(0);
  });

  it("caso de la sección 18: 82% usado, 12 días restantes → alerta THRESHOLD", () => {
    const status = computeCategoryStatus({ budgeted: toCents(500), spent: toCents(410) });
    const alerts = evaluateCategoryAlerts(
      context({ status, remainingDays: 12, projectedClosingSpend: toCents(480), percentTimeElapsed: 60 }),
    );

    const thresholdAlert = alerts.find((a) => a.type === "THRESHOLD");
    expect(thresholdAlert).toBeDefined();
    // 82% cae en el umbral ATTENTION (70-85%) con los umbrales por defecto.
    expect(thresholdAlert?.dedupeKey).toBe("THRESHOLD_ATTENTION");
    expect(thresholdAlert?.message).toContain("82%");
    expect(thresholdAlert?.message).toContain("12 días");
  });

  it("el porcentaje del mensaje no cruza el umbral si el estado no lo cruzó", () => {
    // 90 / 105.89 = 84.99% → ATTENTION. Con Math.round el mensaje decía "85%".
    const status = computeCategoryStatus({ budgeted: toCents(105.89), spent: toCents(90) });
    expect(status.status).toBe("ATTENTION");

    const thresholdAlert = evaluateCategoryAlerts(context({ status })).find((a) => a.type === "THRESHOLD");

    expect(thresholdAlert?.message).toContain("84%");
    expect(thresholdAlert?.message).not.toContain("85%");
  });

  it("categoría excedida genera severidad CRITICAL", () => {
    const status = computeCategoryStatus({ budgeted: toCents(500), spent: toCents(550) });
    const alerts = evaluateCategoryAlerts(context({ status, projectedClosingSpend: toCents(600) }));

    const thresholdAlert = alerts.find((a) => a.type === "THRESHOLD");
    expect(thresholdAlert?.severity).toBe("CRITICAL");
    expect(thresholdAlert?.dedupeKey).toBe("THRESHOLD_EXCEEDED");
  });

  it("caso de la sección 19: proyección de $700 sobre presupuesto de $500 → alerta PROJECTION", () => {
    const status = computeCategoryStatus({ budgeted: toCents(500), spent: toCents(350) });
    const alerts = evaluateCategoryAlerts(
      context({ status, projectedClosingSpend: toCents(700), percentTimeElapsed: 50 }),
    );

    const projectionAlert = alerts.find((a) => a.type === "PROJECTION");
    expect(projectionAlert).toBeDefined();
    expect(projectionAlert?.message).toContain("$700.00");
    expect(projectionAlert?.message).toContain("$200.00");
  });

  it("no genera PROJECTION si lo proyectado no supera el presupuesto", () => {
    const status = computeCategoryStatus({ budgeted: toCents(500), spent: toCents(200) });
    const alerts = evaluateCategoryAlerts(
      context({ status, projectedClosingSpend: toCents(450), percentTimeElapsed: 40 }),
    );
    expect(alerts.find((a) => a.type === "PROJECTION")).toBeUndefined();
  });

  it("caso de la sección 107: 80% usado vs 50% del tiempo → alerta VELOCITY", () => {
    const status = computeCategoryStatus({ budgeted: toCents(500), spent: toCents(400) });
    const alerts = evaluateCategoryAlerts(
      context({ status, percentTimeElapsed: 50, projectedClosingSpend: toCents(500) }),
    );
    expect(alerts.find((a) => a.type === "VELOCITY")).toBeDefined();
  });

  it("no genera VELOCITY si la desviación está dentro del umbral", () => {
    const status = computeCategoryStatus({ budgeted: toCents(500), spent: toCents(250) });
    const alerts = evaluateCategoryAlerts(
      context({ status, percentTimeElapsed: 45, projectedClosingSpend: toCents(480) }),
    );
    expect(alerts.find((a) => a.type === "VELOCITY")).toBeUndefined();
  });

  it("caso de la sección 31: bajo uso con pocos días restantes → alerta IDLE", () => {
    const status = computeCategoryStatus({ budgeted: toCents(500), spent: toCents(100) });
    const alerts = evaluateCategoryAlerts(
      context({ status, remainingDays: 5, projectedClosingSpend: toCents(120), percentTimeElapsed: 83 }),
    );
    const idleAlert = alerts.find((a) => a.type === "IDLE");
    expect(idleAlert).toBeDefined();
    expect(idleAlert?.message).not.toMatch(/gastar|disponible para gastar/i);
  });

  it("no genera IDLE si aún quedan muchos días (bajo uso normal a mitad de período)", () => {
    const status = computeCategoryStatus({ budgeted: toCents(500), spent: toCents(100) });
    const alerts = evaluateCategoryAlerts(
      context({ status, remainingDays: 20, projectedClosingSpend: toCents(200), percentTimeElapsed: 30 }),
    );
    expect(alerts.find((a) => a.type === "IDLE")).toBeUndefined();
  });
});

describe("shouldNotify", () => {
  it("no renotifica si el bucket no cambió (sección 46, anti-spam)", () => {
    expect(shouldNotify("THRESHOLD_RISK", "THRESHOLD_RISK")).toBe(false);
  });

  it("renotifica si el bucket cambió (ej. RISK → EXCEEDED)", () => {
    expect(shouldNotify("THRESHOLD_RISK", "THRESHOLD_EXCEEDED")).toBe(true);
  });

  it("renotifica si no había alerta previa", () => {
    expect(shouldNotify(null, "THRESHOLD_ATTENTION")).toBe(true);
  });
});
