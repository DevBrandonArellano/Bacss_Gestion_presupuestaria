import { computeCategoryStatus, computePercentTimeElapsed, projectClosingSpend } from "@/lib/core/budget-engine";
import { evaluateCategoryAlerts } from "@/lib/core/alerts/budget-alert-engine";
import type { GeneratedAlert } from "@/lib/core/alerts/types";
import { toCents } from "@/lib/core/money";
import {
  detectReallocationOpportunities,
  evaluateCategoryRecommendations,
  type CategoryRecommendationInput,
} from "@/lib/core/recommendations/recommendation-engine";
import type { Recommendation } from "@/lib/core/recommendations/types";
import type { DashboardSummary } from "@/lib/data/repositories/dashboard-repository";

export interface CategoryAlert extends GeneratedAlert {
  categoryId: string;
}

/**
 * Deriva las alertas activas del presupuesto a partir del `DashboardSummary`
 * ya calculado — no vuelve a tocar la DB. Punto único de wiring entre
 * `budget-alert-engine.ts` (dominio puro) y la capa de datos (sección G del
 * plan); la UI solo muestra lo que esta función devuelve, nunca recalcula.
 */
export function computeBudgetAlerts(summary: DashboardSummary): CategoryAlert[] {
  if (!summary.budget) return [];

  return summary.categories.flatMap((category) => {
    const status = computeCategoryStatus({
      budgeted: toCents(category.budgeted),
      spent: toCents(category.spent),
    });

    const projectedClosingSpend = projectClosingSpend({
      spent: status.spent,
      elapsedDays: summary.elapsedDays,
      totalDays: summary.totalDays,
    });

    const percentTimeElapsed = computePercentTimeElapsed(summary.elapsedDays, summary.totalDays);

    const alerts = evaluateCategoryAlerts({
      categoryName: category.categoryName,
      status,
      projectedClosingSpend,
      percentTimeElapsed,
      remainingDays: summary.remainingDays,
    });

    return alerts.map((alert) => ({ ...alert, categoryId: category.categoryId }));
  });
}

/**
 * Equivalente para el motor de recomendaciones (sección H del plan) — incluye
 * las oportunidades de redistribución con `allocationId` ya resuelto, para
 * que "aplicar redistribución" no necesite recalcular nada en el cliente.
 */
export function computeBudgetRecommendations(summary: DashboardSummary): Recommendation[] {
  if (!summary.budget) return [];

  const inputs: CategoryRecommendationInput[] = summary.categories.map((category) => ({
    categoryId: category.categoryId,
    categoryName: category.categoryName,
    allocationId: category.allocationId,
    remainingDays: summary.remainingDays,
    status: computeCategoryStatus({
      budgeted: toCents(category.budgeted),
      spent: toCents(category.spent),
    }),
  }));

  return [
    ...inputs.flatMap((input) => evaluateCategoryRecommendations(input)),
    ...detectReallocationOpportunities(inputs),
  ];
}
