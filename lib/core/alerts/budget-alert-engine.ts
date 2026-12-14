import type { CategoryStatus } from "@/lib/core/budget-engine";
import { computeSpendingVelocity } from "@/lib/core/budget-engine";
import { DEFAULT_THRESHOLDS, type BudgetThresholds } from "@/lib/core/budget-status";
import { fromCents, type Cents } from "@/lib/core/money";
import type { GeneratedAlert } from "@/lib/core/alerts/types";
import { displayPercent } from "@/lib/core/percent";

export interface AlertEvaluationConfig {
  thresholds: BudgetThresholds;
  /** Desviación mínima (puntos porcentuales) entre % usado y % tiempo transcurrido para alertar (sección 107). */
  velocityDeviationThreshold: number;
  /** % de uso por debajo del cual una categoría se considera subutilizada (sección 31). */
  lowUsageThreshold: number;
  /** Solo alertar bajo uso cuando quedan pocos días del período. */
  lowUsageMaxDaysRemaining: number;
}

export const DEFAULT_ALERT_CONFIG: AlertEvaluationConfig = {
  thresholds: DEFAULT_THRESHOLDS,
  velocityDeviationThreshold: 15,
  lowUsageThreshold: 30,
  lowUsageMaxDaysRemaining: 5,
};

export interface CategoryAlertContext {
  categoryName: string;
  status: CategoryStatus;
  projectedClosingSpend: Cents;
  percentTimeElapsed: number;
  remainingDays: number;
}

function money(cents: Cents): string {
  return `$${fromCents(cents).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function threshold(ctx: CategoryAlertContext): GeneratedAlert | null {
  const { status, categoryName, remainingDays } = ctx;
  if (status.status === "NORMAL") return null;

  const severity = status.status === "EXCEEDED" ? "CRITICAL" : status.status === "RISK" ? "WARNING" : "INFO";
  const percent = displayPercent(status.percentUsed);

  return {
    type: "THRESHOLD",
    severity,
    dedupeKey: `THRESHOLD_${status.status}`,
    code: status.status === "EXCEEDED" ? "THRESHOLD_EXCEEDED" : "THRESHOLD_USED",
    params: { category: categoryName, percent, days: remainingDays },
    message:
      status.status === "EXCEEDED"
        ? `${categoryName} superó su presupuesto (${percent}% utilizado).`
        : `${categoryName} ha utilizado el ${percent}% de su presupuesto y quedan ${remainingDays} días.`,
  };
}

function projection(ctx: CategoryAlertContext): GeneratedAlert | null {
  const { projectedClosingSpend, status, categoryName } = ctx;
  if (projectedClosingSpend <= status.budgeted) return null;

  const overage = projectedClosingSpend - status.budgeted;
  return {
    type: "PROJECTION",
    severity: "WARNING",
    dedupeKey: "PROJECTION",
    code: "PROJECTION",
    params: { category: categoryName, projectedCents: projectedClosingSpend, overageCents: overage },
    message: `Al ritmo actual de gasto, ${categoryName} podría terminar el período en ${money(projectedClosingSpend)}, superando el presupuesto en ${money(overage)}.`,
  };
}

function velocity(ctx: CategoryAlertContext, config: AlertEvaluationConfig): GeneratedAlert | null {
  const deviation = computeSpendingVelocity(ctx.status.percentUsed, ctx.percentTimeElapsed);
  if (deviation <= config.velocityDeviationThreshold) return null;

  return {
    type: "VELOCITY",
    severity: "WARNING",
    dedupeKey: "VELOCITY",
    code: "VELOCITY",
    params: {
      category: ctx.categoryName,
      used: displayPercent(ctx.status.percentUsed),
      elapsed: displayPercent(ctx.percentTimeElapsed),
    },
    message: `${ctx.categoryName} se está gastando más rápido de lo esperado: ${displayPercent(ctx.status.percentUsed)}% del presupuesto usado frente a ${displayPercent(ctx.percentTimeElapsed)}% del tiempo transcurrido.`,
  };
}

function idle(ctx: CategoryAlertContext, config: AlertEvaluationConfig): GeneratedAlert | null {
  const { status, remainingDays, categoryName } = ctx;
  if (status.percentUsed >= config.lowUsageThreshold) return null;
  if (remainingDays > config.lowUsageMaxDaysRemaining) return null;

  return {
    type: "IDLE",
    severity: "INFO",
    dedupeKey: "IDLE",
    code: "IDLE",
    params: { category: categoryName, percent: displayPercent(status.percentUsed) },
    message: `${categoryName} presenta un nivel de utilización inferior al esperado (${displayPercent(status.percentUsed)}%).`,
  };
}

/**
 * Evalúa las 4 reglas de alerta (sección G del plan) para una categoría. Cada
 * regla es independiente: pueden dispararse varias a la vez (p.ej. THRESHOLD
 * y PROJECTION simultáneamente). No decide envío ni persistencia — eso lo
 * hace la capa de datos comparando `dedupeKey` contra el último `BudgetAlert`
 * guardado (sección 46, anti-spam).
 */
export function evaluateCategoryAlerts(
  ctx: CategoryAlertContext,
  config: AlertEvaluationConfig = DEFAULT_ALERT_CONFIG,
): GeneratedAlert[] {
  return [threshold(ctx), projection(ctx), velocity(ctx, config), idle(ctx, config)].filter(
    (alert): alert is GeneratedAlert => alert !== null,
  );
}

/**
 * Una alerta debe (re)notificarse solo si su `dedupeKey` cambió respecto a la
 * última vez (p.ej. pasó de RISK a EXCEEDED), o si no existía antes.
 */
export function shouldNotify(previousDedupeKey: string | null | undefined, newDedupeKey: string): boolean {
  return previousDedupeKey !== newDedupeKey;
}
