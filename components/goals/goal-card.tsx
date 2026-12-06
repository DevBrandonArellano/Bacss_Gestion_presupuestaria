import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { GOAL_PRIORITY_LABEL, GOAL_STATUS_META } from "@/components/goals/goal-meta";
import { GoalProgressBar } from "@/components/goals/goal-progress-bar";
import { fromCents } from "@/lib/core/money";
import type { GoalView } from "@/lib/data/repositories/goal-repository";
import { formatDate, formatMoney } from "@/lib/format";

/** Una línea que explica qué falta para cumplir la meta. */
export function goalHint(goal: GoalView): string {
  const { progress } = goal;
  switch (progress.status) {
    case "COMPLETED":
      return "¡Meta cumplida!";
    case "OVERDUE":
      return `La fecha pasó; faltan ${formatMoney(fromCents(progress.remainingCents))}.`;
    case "NO_DATE":
      return progress.projectedDate
        ? `A tu ritmo actual la cumples hacia el ${formatDate(progress.projectedDate)}.`
        : "Aún no hay aportes recientes para estimar una fecha.";
    default:
      return `Aporta ${formatMoney(fromCents(progress.monthlyNeededCents ?? 0))} al mes para llegar al ${formatDate(goal.targetDate!)}.`;
  }
}

export function GoalCard({ goal }: { goal: GoalView }) {
  const status = GOAL_STATUS_META[goal.progress.status];
  return (
    <li>
      <Link
        href={`/metas/${goal.id}`}
        className="group flex flex-col gap-3 rounded-3xl p-5 neu-raised transition-shadow hover:neu-raised-sm"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 flex-col gap-0.5">
            <span className="truncate text-lg font-extrabold">{goal.name}</span>
            <span className="text-xs text-muted-foreground">Prioridad {GOAL_PRIORITY_LABEL[goal.priority].toLowerCase()}</span>
          </div>
          <span
            className="shrink-0 rounded-full px-3 py-1 text-xs font-bold neu-inset-sm"
            style={{ color: status.color }}
          >
            {status.label}
          </span>
        </div>
        <div className="flex items-baseline justify-between gap-2 tabular-nums">
          <span className="text-2xl font-extrabold">{formatMoney(goal.currentAmount)}</span>
          <span className="text-sm text-muted-foreground">
            de {formatMoney(goal.targetAmount)} · {goal.progress.percent}%
          </span>
        </div>
        <GoalProgressBar name={goal.name} percent={goal.progress.percent} color={status.color} />
        <span className="flex items-center justify-between gap-2 text-sm text-muted-foreground">
          {goalHint(goal)}
          <ChevronRight className="size-4 shrink-0 transition-transform group-hover:translate-x-0.5" aria-hidden />
        </span>
      </Link>
    </li>
  );
}
