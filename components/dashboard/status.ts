import type { DashboardCategorySummary } from "@/lib/data/repositories/dashboard-repository";

export type CategoryStatusKey = DashboardCategorySummary["status"];

/** Color de cada estado de categoría (una sola fuente para leyenda, gráficos y barras); el nombre está en `d.insights.status`. */
export const STATUS_META: Record<CategoryStatusKey, { colorVar: string }> = {
  NORMAL: { colorVar: "var(--color-status-good)" },
  ATTENTION: { colorVar: "var(--color-status-warning)" },
  RISK: { colorVar: "var(--color-status-serious)" },
  EXCEEDED: { colorVar: "var(--color-status-critical)" },
};

export const STATUS_ORDER: CategoryStatusKey[] = ["NORMAL", "ATTENTION", "RISK", "EXCEEDED"];
