import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { GOAL_STATUS_META } from "@/components/goals/goal-meta";
import { GoalProgressBar } from "@/components/goals/goal-progress-bar";
import { fromCents } from "@/lib/core/money";
import type { GoalView } from "@/lib/data/repositories/goal-repository";
import { getI18n, type I18n } from "@/lib/i18n/server";
import { interpolate } from "@/lib/i18n/translate";

/** Una línea que explica qué falta para cumplir la meta. */
export function goalHint(goal: GoalView, { d, f }: Pick<I18n, "d" | "f">): string {
  const { progress } = goal;
  const t = d.goals.hints;
  switch (progress.status) {
    case "COMPLETED":
      return t.completed;
    case "OVERDUE":
      return interpolate(t.overdue, { amount: f.money(fromCents(progress.remainingCents)) });
    case "NO_DATE":
      return progress.projectedDate ? interpolate(t.projected, { date: f.date(progress.projectedDate) }) : t.noPace;
    default:
      return interpolate(t.monthly, {
        amount: f.money(fromCents(progress.monthlyNeededCents ?? 0)),
        date: f.date(goal.targetDate!),
      });
  }
}

export async function GoalCard({ goal }: { goal: GoalView }) {
  const i18n = await getI18n();
  const { d, f } = i18n;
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
            <span className="text-xs text-muted-foreground">{d.goals.priorityLine[goal.priority]}</span>
          </div>
          <span
            className="shrink-0 rounded-full px-3 py-1 text-xs font-bold neu-inset-sm"
            style={{ color: status.color }}
          >
            {d.goals.status[goal.progress.status]}
          </span>
        </div>
        <div className="flex items-baseline justify-between gap-2 tabular-nums">
          <span className="text-2xl font-extrabold">{f.money(goal.currentAmount)}</span>
          <span className="text-sm text-muted-foreground">
            {interpolate(d.goals.ofTarget, { amount: f.money(goal.targetAmount) })} · {goal.progress.percent}%
          </span>
        </div>
        <GoalProgressBar name={goal.name} percent={goal.progress.percent} color={status.color} />
        <span className="flex items-center justify-between gap-2 text-sm text-muted-foreground">
          {goalHint(goal, i18n)}
          <ChevronRight className="size-4 shrink-0 transition-transform group-hover:translate-x-0.5" aria-hidden />
        </span>
      </Link>
    </li>
  );
}
