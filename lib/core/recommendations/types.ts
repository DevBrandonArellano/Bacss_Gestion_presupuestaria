export type RecommendationType =
  | "OVERBUDGET_RISK"
  | "LOW_USAGE"
  | "ACCELERATED_SPENDING"
  | "REALLOCATION_OPPORTUNITY";

export type RecommendationPriority = "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";

export interface RecommendationReallocation {
  fromAllocationId: string;
  toAllocationId: string;
  /** Monto sugerido en centavos — nunca se aplica solo, requiere confirmación explícita del usuario (sección 25-26, 110). */
  amountCents: number;
}

export interface Recommendation {
  type: RecommendationType;
  /**
   * Datos para armar los textos en cualquier idioma (`insights.recommendations.<type>`).
   * Claves `...Cents`: montos en centavos. `avg` ausente = sin historial.
   */
  params: Record<string, string | number>;
  priority: RecommendationPriority;
  /** Hecho objetivo detectado (sección 73). */
  whatDetected: string;
  /** Contexto que explica por qué se generó (sección 73). */
  why: string;
  /** Siempre en modo condicional, nunca una orden ni un movimiento automático (sección 25, 33, 110). */
  suggestion: string;
  relatedCategoryIds: string[];
  /** Solo presente en REALLOCATION_OPPORTUNITY cuando se conocen los allocationId de ambas categorías — permite aplicar la sugerencia sin recalcular montos en la UI. */
  reallocation?: RecommendationReallocation;
}
