import { getI18n } from "@/lib/i18n/server";
import { interpolate } from "@/lib/i18n/translate";

/** Barra de progreso hundida para una meta; `percent` 0–100. */
export async function GoalProgressBar({ name, percent, color }: { name: string; percent: number; color: string }) {
  const { d } = await getI18n();
  return (
    <div
      className="h-3 overflow-hidden rounded-full neu-inset-sm"
      role="progressbar"
      aria-label={interpolate(d.goals.achieved, { name, percent })}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={percent}
    >
      <div
        className="h-full rounded-full transition-[width] duration-700"
        style={{
          width: `${percent}%`,
          backgroundImage: `linear-gradient(90deg, color-mix(in oklab, ${color}, white 25%), ${color})`,
        }}
      />
    </div>
  );
}
