import type { GoalStatus } from "@/lib/core/goals/goal-progress";

export const GOAL_STATUS_META: Record<GoalStatus, { label: string; color: string }> = {
  COMPLETED: { label: "Cumplida", color: "var(--color-status-good)" },
  ON_TRACK: { label: "Al día", color: "var(--color-status-good)" },
  BEHIND: { label: "Atrasada", color: "var(--color-status-warning)" },
  OVERDUE: { label: "Vencida", color: "var(--color-status-critical)" },
  NO_DATE: { label: "Sin fecha", color: "var(--color-primary)" },
  NEW: { label: "Recién creada", color: "var(--color-primary)" },
};

export const GOAL_PRIORITY_LABEL = { HIGH: "Alta", MEDIUM: "Media", LOW: "Baja" } as const;
