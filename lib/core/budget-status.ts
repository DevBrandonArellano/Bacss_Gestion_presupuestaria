/**
 * Estados de presupuesto (sección 17 del brief) — umbrales configurables,
 * nunca hardcodeados en la lógica de negocio.
 */
export type BudgetStatus = "NORMAL" | "ATTENTION" | "RISK" | "EXCEEDED";

export interface BudgetThresholds {
  attention: number;
  risk: number;
  exceeded: number;
}

export const DEFAULT_THRESHOLDS: BudgetThresholds = {
  attention: 70,
  risk: 85,
  exceeded: 100,
};

export function resolveBudgetStatus(
  percentUsed: number,
  thresholds: BudgetThresholds = DEFAULT_THRESHOLDS,
): BudgetStatus {
  if (percentUsed >= thresholds.exceeded) return "EXCEEDED";
  if (percentUsed >= thresholds.risk) return "RISK";
  if (percentUsed >= thresholds.attention) return "ATTENTION";
  return "NORMAL";
}
