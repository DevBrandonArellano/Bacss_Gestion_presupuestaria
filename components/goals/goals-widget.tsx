import Link from "next/link";
import { ChevronRight, Target } from "lucide-react";
import { GOAL_STATUS_META } from "@/components/goals/goal-meta";
import { GoalProgressBar } from "@/components/goals/goal-progress-bar";
import type { GoalView } from "@/lib/data/repositories/goal-repository";
import { getI18n } from "@/lib/i18n/server";
import { interpolate } from "@/lib/i18n/translate";

const MAX_VISIBLE = 3;

/** Resumen de metas para el dashboard: las de mayor prioridad, con su progreso. */
export async function GoalsWidget({ goals }: { goals: GoalView[] }) {
  if (goals.length === 0) return null;
  const { d, f } = await getI18n();
  const visible = goals.slice(0, MAX_VISIBLE);

  return (
    <section className="flex flex-col gap-4 rounded-3xl p-5 neu-raised" aria-label={d.goals.title}>
      <div className="flex items-center justify-between gap-3">
        <span className="flex items-center gap-2 text-sm font-semibold text-muted-foreground">
          <Target className="size-5 text-primary" aria-hidden /> {d.goals.title}
        </span>
        <Link href="/metas" className="flex items-center gap-1 text-sm font-semibold text-primary hover:underline">
          {goals.length > MAX_VISIBLE ? interpolate(d.goals.widget.seeCount, { count: goals.length }) : d.goals.widget.seeAll} <ChevronRight className="size-4" aria-hidden />
        </Link>
      </div>
      <ul className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {visible.map((goal) => {
          const status = GOAL_STATUS_META[goal.progress.status];
          return (
            <li key={goal.id}>
              <Link href={`/metas/${goal.id}`} className="flex flex-col gap-2 rounded-2xl p-3 hover:neu-inset-sm">
                <span className="flex items-baseline justify-between gap-2">
                  <span className="truncate font-bold">{goal.name}</span>
                  <span className="shrink-0 text-xs font-bold tabular-nums" style={{ color: status.color }}>
                    {goal.progress.percent}%
                  </span>
                </span>
                <GoalProgressBar name={goal.name} percent={goal.progress.percent} color={status.color} />
                <span className="text-xs text-muted-foreground tabular-nums">
                  {interpolate(d.goals.widget.of, { current: f.money(goal.currentAmount), target: f.money(goal.targetAmount) })}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
