export type RecommendationType =
  | "OVERBUDGET_RISK"
  | "LOW_USAGE"
  | "ACCELERATED_SPENDING"
  | "REALLOCATION_OPPORTUNITY";

export type RecommendationPriority = "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";

export interface Recommendation {
  type: RecommendationType;
  priority: RecommendationPriority;
  /** Hecho objetivo detectado (sección 73). */
  whatDetected: string;
  /** Contexto que explica por qué se generó (sección 73). */
  why: string;
  /** Siempre en modo condicional, nunca una orden ni un movimiento automático (sección 25, 33, 110). */
  suggestion: string;
  relatedCategoryIds: string[];
}
