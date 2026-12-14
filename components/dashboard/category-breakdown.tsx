import { STATUS_META } from "@/components/dashboard/status";
import { displayPercent } from "@/lib/core/percent";
import type { DashboardCategorySummary } from "@/lib/data/repositories/dashboard-repository";
import { getI18n } from "@/lib/i18n/server";
import { interpolate } from "@/lib/i18n/translate";

/** Una barra hundida por categoría, coloreada por su estado (más riesgo primero). */
export async function CategoryBreakdown({ categories }: { categories: DashboardCategorySummary[] }) {
  const { d, f } = await getI18n();
  const sorted = [...categories].sort((a, b) => b.percentUsed - a.percentUsed);

  return (
    <ul className="flex flex-col gap-4">
      {sorted.map((category) => {
        const meta = STATUS_META[category.status];
        const width = Math.max(0, Math.min(100, category.percentUsed));
        return (
          <li key={category.allocationId} className="flex flex-col gap-2">
            <div className="flex items-baseline justify-between gap-3 text-sm">
              <span className="flex items-center gap-2 font-semibold">
                <span className="size-2.5 rounded-full" style={{ backgroundColor: meta.colorVar }} aria-hidden />
                {category.categoryName}
              </span>
              <span className="text-xs text-muted-foreground tabular-nums">
                {f.money(category.spent)} / {f.money(category.budgeted)} ·{" "}
                <span className="font-semibold" style={{ color: meta.colorVar }}>
                  {interpolate(d.insights.dashboard.percentUsed, { percent: displayPercent(category.percentUsed) })} · {d.insights.status[category.status]}
                </span>
              </span>
            </div>
            <div
              className="h-3 overflow-hidden rounded-full neu-inset-sm"
              role="progressbar"
              aria-label={`${category.categoryName}: ${interpolate(d.insights.dashboard.percentUsed, { percent: displayPercent(category.percentUsed) })}`}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(width)}
            >
              <div
                className="h-full rounded-full transition-[width] duration-700"
                style={{
                  width: `${width}%`,
                  backgroundImage: `linear-gradient(90deg, color-mix(in oklab, ${meta.colorVar}, white 25%), ${meta.colorVar})`,
                }}
              />
            </div>
          </li>
        );
      })}
    </ul>
  );
}
