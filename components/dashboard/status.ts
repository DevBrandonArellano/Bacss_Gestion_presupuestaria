import type { DashboardCategorySummary } from "@/lib/data/repositories/dashboard-repository";

export type CategoryStatusKey = DashboardCategorySummary["status"];

/** Etiqueta y color de cada estado de categoría (una sola fuente para leyenda, gráficos y barras). */
export const STATUS_META: Record<CategoryStatusKey, { label: string; colorVar: string }> = {
  NORMAL: { label: "Normal", colorVar: "var(--color-status-good)" },
  ATTENTION: { label: "Atención", colorVar: "var(--color-status-warning)" },
  RISK: { label: "Riesgo", colorVar: "var(--color-status-serious)" },
  EXCEEDED: { label: "Excedido", colorVar: "var(--color-status-critical)" },
};

export const STATUS_ORDER: CategoryStatusKey[] = ["NORMAL", "ATTENTION", "RISK", "EXCEEDED"];
