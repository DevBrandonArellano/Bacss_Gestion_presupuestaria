import type { GoalStatus } from "@/lib/core/goals/goal-progress";

/** Color de cada estado; el nombre está en `d.goals.status`. */
export const GOAL_STATUS_META: Record<GoalStatus, { color: string }> = {
  COMPLETED: { color: "var(--color-status-good)" },
  ON_TRACK: { color: "var(--color-status-good)" },
  BEHIND: { color: "var(--color-status-warning)" },
  OVERDUE: { color: "var(--color-status-critical)" },
  NO_DATE: { color: "var(--color-primary)" },
  NEW: { color: "var(--color-primary)" },
};

export const GOAL_PRIORITIES = ["HIGH", "MEDIUM", "LOW"] as const;
export type GoalPriority = (typeof GOAL_PRIORITIES)[number];
