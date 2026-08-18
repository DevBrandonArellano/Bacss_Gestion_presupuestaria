import { type Cents, sumCents } from "@/lib/core/money";
import {
  type BudgetStatus,
  type BudgetThresholds,
  DEFAULT_THRESHOLDS,
  resolveBudgetStatus,
} from "@/lib/core/budget-status";

function percentOf(numerator: Cents, denominator: Cents): number {
  if (denominator <= 0) {
    return numerator > 0 ? Infinity : 0;
  }
  return (numerator / denominator) * 100;
}

export interface CategoryStatusInput {
  budgeted: Cents;
  spent: Cents;
  /** Gastos futuros conocidos aún no registrados (sección 21-22). */
  committed?: Cents;
}

export interface CategoryStatus {
  budgeted: Cents;
  spent: Cents;
  committed: Cents;
  /** budgeted - spent (sección 16). */
  available: Cents;
  /** budgeted - spent - committed (sección 22). */
  availableReal: Cents;
  percentUsed: number;
  status: BudgetStatus;
}

export function computeCategoryStatus(
  input: CategoryStatusInput,
  thresholds: BudgetThresholds = DEFAULT_THRESHOLDS,
): CategoryStatus {
  const { budgeted, spent } = input;
  const committed = input.committed ?? 0;
  const percentUsed = percentOf(spent, budgeted);

  return {
    budgeted,
    spent,
    committed,
    available: budgeted - spent,
    availableReal: budgeted - spent - committed,
    percentUsed,
    status: resolveBudgetStatus(percentUsed, thresholds),
  };
}

export interface ProjectionInput {
  spent: Cents;
  /** Gastos futuros conocidos que aún no forman parte de `spent` (sección 21). */
  committed?: Cents;
  elapsedDays: number;
  totalDays: number;
}

/**
 * Proyección lineal: ritmo de gasto observado extrapolado al total del
 * período, más los gastos comprometidos conocidos (sección 19-22). Punto de
 * extensión documentado para metodologías más avanzadas (promedio móvil,
 * tendencia, estacionalidad — sección 20) sin romper la firma de la función.
 */
export function projectClosingSpend(input: ProjectionInput): Cents {
  const { spent, totalDays } = input;
  const committed = input.committed ?? 0;

  if (totalDays <= 0) {
    throw new Error("totalDays debe ser mayor a 0");
  }

  const elapsedDays = Math.min(Math.max(input.elapsedDays, 0), totalDays);
  if (elapsedDays === 0) {
    return spent + committed;
  }

  const dailyRate = spent / elapsedDays;
  const projectedFromRate = Math.round(dailyRate * totalDays);
  return projectedFromRate + committed;
}

export interface Variance {
  absolute: Cents;
  /** Porcentaje de desviación respecto al presupuesto (sección 64). */
  percentage: number;
}

export function computeVariance(budgeted: Cents, actual: Cents): Variance {
  const absolute = actual - budgeted;
  return { absolute, percentage: percentOf(absolute, budgeted) };
}

/**
 * Cuánto se puede gastar por día sin exceder el presupuesto (sección 23-24).
 * `null` cuando no quedan días para distribuir.
 */
export function computeDailyAllowance(
  availableReal: Cents,
  remainingDays: number,
): Cents | null {
  if (remainingDays <= 0) return null;
  return Math.round(availableReal / remainingDays);
}

export function computePercentTimeElapsed(elapsedDays: number, totalDays: number): number {
  if (totalDays <= 0) {
    throw new Error("totalDays debe ser mayor a 0");
  }
  const clamped = Math.min(Math.max(elapsedDays, 0), totalDays);
  return (clamped / totalDays) * 100;
}

/**
 * Desviación entre % de presupuesto usado y % de tiempo transcurrido
 * (sección 107). Positivo = gastando más rápido de lo esperado.
 */
export function computeSpendingVelocity(
  percentUsed: number,
  percentTimeElapsed: number,
): number {
  return percentUsed - percentTimeElapsed;
}

export interface AllocationValidationInput {
  totalBudget: Cents;
  allocations: Cents[];
  allowFlexible?: boolean;
}

export interface AllocationValidationResult {
  totalAllocated: Cents;
  excess: Cents;
  isValid: boolean;
}

/**
 * La suma de asignaciones no debería superar el presupuesto global, salvo
 * que se active explícitamente `allowFlexible` (sección 4).
 */
export function validateAllocations(
  input: AllocationValidationInput,
): AllocationValidationResult {
  const totalAllocated = sumCents(...input.allocations);
  const excess = Math.max(totalAllocated - input.totalBudget, 0);
  return {
    totalAllocated,
    excess,
    isValid: input.allowFlexible === true || excess === 0,
  };
}
