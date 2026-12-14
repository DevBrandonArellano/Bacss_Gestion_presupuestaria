import type { CategoryStatus } from "@/lib/core/budget-engine";
import { fromCents, type Cents } from "@/lib/core/money";
import type { Recommendation, RecommendationPriority } from "@/lib/core/recommendations/types";
import { displayPercent } from "@/lib/core/percent";

function money(cents: Cents): string {
  return `$${fromCents(cents).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export interface CategoryRecommendationInput {
  categoryId: string;
  categoryName: string;
  status: CategoryStatus;
  remainingDays: number;
  /** Promedio de % usado en períodos anteriores, si hay historial disponible (sección 50, 73). */
  historicalAveragePercentUsed?: number;
  /** Id de la asignación (`Budget2CategoryAllocation`) — si se conoce, permite ofrecer "aplicar redistribución" sin recalcular en la UI. */
  allocationId?: string;
}

export interface RecommendationEngineConfig {
  /** Desviación mínima (puntos porcentuales) sobre el promedio histórico para señalar gasto acelerado. */
  acceleratedSpendingDeviation: number;
  lowUsageThreshold: number;
}

export const DEFAULT_RECOMMENDATION_CONFIG: RecommendationEngineConfig = {
  acceleratedSpendingDeviation: 20,
  lowUsageThreshold: 30,
};

function priorityForStatus(status: CategoryStatus["status"]): RecommendationPriority {
  return status === "EXCEEDED" ? "CRITICAL" : status === "RISK" ? "HIGH" : "MEDIUM";
}

function detectOverbudgetRisk(cat: CategoryRecommendationInput): Recommendation | null {
  const { status, categoryName, remainingDays } = cat;
  if (status.status !== "RISK" && status.status !== "EXCEEDED") return null;

  const percent = displayPercent(status.percentUsed);
  const why =
    cat.historicalAveragePercentUsed !== undefined
      ? `En períodos anteriores el promedio de uso para esta categoría fue ${displayPercent(cat.historicalAveragePercentUsed)}%.`
      : "No hay historial suficiente todavía para comparar con períodos anteriores.";

  return {
    type: "OVERBUDGET_RISK",
    priority: priorityForStatus(status.status),
    params: {
      category: categoryName,
      percent,
      days: remainingDays,
      ...(cat.historicalAveragePercentUsed !== undefined ? { avg: displayPercent(cat.historicalAveragePercentUsed) } : {}),
    },
    whatDetected: `${categoryName} ha consumido el ${percent}% de su presupuesto con ${remainingDays} días restantes.`,
    why,
    suggestion: `Podrías revisar los gastos recientes de ${categoryName} para evaluar si conviene ajustarlos.`,
    relatedCategoryIds: [cat.categoryId],
  };
}

function detectLowUsage(
  cat: CategoryRecommendationInput,
  config: RecommendationEngineConfig,
): Recommendation | null {
  if (cat.status.percentUsed >= config.lowUsageThreshold) return null;
  if (cat.historicalAveragePercentUsed === undefined || cat.historicalAveragePercentUsed >= config.lowUsageThreshold) {
    return null;
  }

  return {
    type: "LOW_USAGE",
    priority: "LOW",
    params: {
      category: cat.categoryName,
      threshold: config.lowUsageThreshold,
      avg: displayPercent(cat.historicalAveragePercentUsed),
    },
    whatDetected: `${cat.categoryName} ha usado consistentemente menos del ${config.lowUsageThreshold}% de su presupuesto (histórico: ${displayPercent(cat.historicalAveragePercentUsed)}%).`,
    why: "Esta categoría presenta un nivel de utilización inferior al esperado de forma sostenida.",
    suggestion: `Podrías revisar si el presupuesto asignado a ${cat.categoryName} sigue siendo el adecuado.`,
    relatedCategoryIds: [cat.categoryId],
  };
}

function detectAcceleratedSpending(
  cat: CategoryRecommendationInput,
  config: RecommendationEngineConfig,
): Recommendation | null {
  if (cat.historicalAveragePercentUsed === undefined) return null;
  const deviation = cat.status.percentUsed - cat.historicalAveragePercentUsed;
  if (deviation < config.acceleratedSpendingDeviation) return null;

  return {
    type: "ACCELERATED_SPENDING",
    priority: "MEDIUM",
    params: {
      category: cat.categoryName,
      used: displayPercent(cat.status.percentUsed),
      avg: displayPercent(cat.historicalAveragePercentUsed),
    },
    whatDetected: `${cat.categoryName} está consumiendo su presupuesto más rápido que en períodos anteriores (${displayPercent(cat.status.percentUsed)}% vs. promedio histórico de ${displayPercent(cat.historicalAveragePercentUsed)}%).`,
    why: "La desviación respecto al promedio histórico supera el umbral configurado.",
    suggestion: `Podrías revisar qué gastos de ${cat.categoryName} explican este aumento.`,
    relatedCategoryIds: [cat.categoryId],
  };
}

/**
 * Empareja categorías en riesgo (RISK/EXCEEDED) con categorías donantes
 * (NORMAL, con disponible > 0) y sugiere un monto de redistribución — nunca
 * lo ejecuta (sección 25-26, 110). El monto sugerido es el menor entre lo que
 * le falta a la categoría en riesgo para volver a NORMAL y lo que el donante
 * tiene disponible.
 */
/**
 * Mínimo monto X (centavos) que hay que sumarle a lo asignado para que la
 * categoría quede por debajo del umbral de riesgo: spent / (budgeted + X) < risk%.
 * Ojo: no es `spent − risk% × budgeted` — mover dinero también sube lo asignado,
 * así que ese cálculo deja la categoría todavía en RISK.
 */
function amountToLeaveRisk(spent: Cents, budgeted: Cents, riskPercent: number): Cents {
  const minBudgetBelowRisk = Math.floor((spent * 100) / riskPercent) + 1;
  return Math.max(minBudgetBelowRisk - budgeted, 0);
}

/**
 * Máximo monto X (centavos) que una donante puede ceder sin entrar ella misma
 * en riesgo: spent / (budgeted − X) < risk%. Nunca más de lo que tiene disponible.
 */
function maxSafeDonation(spent: Cents, budgeted: Cents, riskPercent: number): Cents {
  const minBudgetBelowRisk = Math.floor((spent * 100) / riskPercent) + 1;
  return Math.max(Math.min(budgeted - minBudgetBelowRisk, budgeted - spent), 0);
}

export function detectReallocationOpportunities(
  categories: CategoryRecommendationInput[],
  thresholds: { risk: number } = { risk: 85 },
): Recommendation[] {
  const donors = categories
    .filter((c) => c.status.status === "NORMAL")
    .map((c) => ({ category: c, capacity: maxSafeDonation(c.status.spent, c.status.budgeted, thresholds.risk) }))
    .filter((d) => d.capacity > 0)
    .sort((a, b) => b.capacity - a.capacity);

  const recommendations: Recommendation[] = [];

  for (const risky of categories) {
    if (risky.status.status !== "RISK" && risky.status.status !== "EXCEEDED") continue;

    const match = donors.find((d) => d.category.categoryId !== risky.categoryId);
    if (!match) continue;
    const donor = match.category;

    const needed = amountToLeaveRisk(risky.status.spent, risky.status.budgeted, thresholds.risk);
    const suggestedAmount = Math.min(needed, match.capacity);
    if (suggestedAmount <= 0) continue;

    recommendations.push({
      type: "REALLOCATION_OPPORTUNITY",
      priority: priorityForStatus(risky.status.status),
      params: {
        category: risky.categoryName,
        donor: donor.categoryName,
        availableCents: donor.status.available,
        unused: 100 - displayPercent(donor.status.percentUsed),
        amountCents: suggestedAmount,
      },
      whatDetected: `${risky.categoryName} presenta riesgo de superar su presupuesto.`,
      why: `${donor.categoryName} tiene ${money(donor.status.available)} disponibles (${100 - displayPercent(donor.status.percentUsed)}% de su presupuesto sin usar).`,
      suggestion: `Considera revisar una redistribución de hasta ${money(suggestedAmount)} desde ${donor.categoryName} hacia ${risky.categoryName}.`,
      relatedCategoryIds: [risky.categoryId, donor.categoryId],
      reallocation:
        donor.allocationId && risky.allocationId
          ? { fromAllocationId: donor.allocationId, toAllocationId: risky.allocationId, amountCents: suggestedAmount }
          : undefined,
    });
  }

  return recommendations;
}

export function evaluateCategoryRecommendations(
  cat: CategoryRecommendationInput,
  config: RecommendationEngineConfig = DEFAULT_RECOMMENDATION_CONFIG,
): Recommendation[] {
  return [detectOverbudgetRisk(cat), detectLowUsage(cat, config), detectAcceleratedSpending(cat, config)].filter(
    (r): r is Recommendation => r !== null,
  );
}
