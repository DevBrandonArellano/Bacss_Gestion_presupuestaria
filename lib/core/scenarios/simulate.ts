import { computeCategoryStatus, computePercentTimeElapsed, projectClosingSpend } from "@/lib/core/budget-engine";
import { evaluateCategoryAlerts } from "@/lib/core/alerts/budget-alert-engine";
import type { GeneratedAlert } from "@/lib/core/alerts/types";
import type { BudgetStatus } from "@/lib/core/budget-status";
import type { Cents } from "@/lib/core/money";

export interface ScenarioBase {
  incomeCents: Cents;
  elapsedDays: number;
  totalDays: number;
  remainingDays: number;
  categories: { categoryId: string; name: string; budgetedCents: Cents; spentCents: Cents }[];
}

export interface CategoryAdjustment {
  /** Cambio porcentual del presupuesto (−20 = recorte del 20 %). */
  budgetPercent: number;
  /** Gasto extra puntual: se suma al gasto y a la proyección, sin extrapolarse. */
  extraSpendCents: Cents;
}

export interface ScenarioAdjustments {
  incomeDeltaCents: Cents;
  categories: Record<string, CategoryAdjustment>;
}

export const EMPTY_ADJUSTMENTS: ScenarioAdjustments = { incomeDeltaCents: 0, categories: {} };

export interface CategorySnapshot {
  budgetedCents: Cents;
  spentCents: Cents;
  projectedCents: Cents;
  percentUsed: number;
  status: BudgetStatus;
}

export interface ScenarioTotals {
  incomeCents: Cents;
  budgetedCents: Cents;
  spentCents: Cents;
  projectedCents: Cents;
  projectedBalanceCents: Cents;
}

export interface ScenarioResult {
  categories: { categoryId: string; name: string; base: CategorySnapshot; scenario: CategorySnapshot; alerts: GeneratedAlert[] }[];
  totals: { base: ScenarioTotals; scenario: ScenarioTotals };
}

function snapshot(base: ScenarioBase, budgetedCents: Cents, spentCents: Cents, extraCents: Cents): CategorySnapshot {
  const status = computeCategoryStatus({ budgeted: budgetedCents, spent: spentCents + extraCents });
  return {
    budgetedCents,
    spentCents: spentCents + extraCents,
    projectedCents: projectClosingSpend({ spent: spentCents, committed: extraCents, elapsedDays: base.elapsedDays, totalDays: base.totalDays }),
    percentUsed: status.percentUsed,
    status: status.status,
  };
}

function totals(incomeCents: Cents, rows: CategorySnapshot[]): ScenarioTotals {
  const sum = (pick: (row: CategorySnapshot) => Cents) => rows.reduce((acc, row) => acc + pick(row), 0);
  const projectedCents = sum((r) => r.projectedCents);
  return {
    incomeCents,
    budgetedCents: sum((r) => r.budgetedCents),
    spentCents: sum((r) => r.spentCents),
    projectedCents,
    projectedBalanceCents: incomeCents - projectedCents,
  };
}

/**
 * "Qué pasa si": aplica ajustes al presupuesto activo y reutiliza los motores
 * existentes (estado, proyección y alertas) — sin ajustes, el resultado es
 * idéntico al del motor de presupuesto. Ajustes de categorías inexistentes se ignoran.
 */
export function simulateScenario(base: ScenarioBase, adjustments: ScenarioAdjustments): ScenarioResult {
  const percentTimeElapsed = computePercentTimeElapsed(base.elapsedDays, base.totalDays);
  const categories = base.categories.map((category) => {
    const adjustment = adjustments.categories[category.categoryId];
    const budgeted = adjustment
      ? Math.max(0, Math.round(category.budgetedCents * (1 + adjustment.budgetPercent / 100)))
      : category.budgetedCents;
    const extra = Math.max(0, adjustment?.extraSpendCents ?? 0);
    const scenario = snapshot(base, budgeted, category.spentCents, extra);
    const alerts = evaluateCategoryAlerts({
      categoryName: category.name,
      status: computeCategoryStatus({ budgeted: scenario.budgetedCents, spent: scenario.spentCents }),
      projectedClosingSpend: scenario.projectedCents,
      percentTimeElapsed,
      remainingDays: base.remainingDays,
    });
    return {
      categoryId: category.categoryId,
      name: category.name,
      base: snapshot(base, category.budgetedCents, category.spentCents, 0),
      scenario,
      alerts,
    };
  });
  return {
    categories,
    totals: {
      base: totals(base.incomeCents, categories.map((c) => c.base)),
      scenario: totals(base.incomeCents + adjustments.incomeDeltaCents, categories.map((c) => c.scenario)),
    },
  };
}
