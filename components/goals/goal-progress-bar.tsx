/** Barra de progreso hundida para una meta; `percent` 0–100. */
export function GoalProgressBar({ name, percent, color }: { name: string; percent: number; color: string }) {
  return (
    <div
      className="h-3 overflow-hidden rounded-full neu-inset-sm"
      role="progressbar"
      aria-label={`${name}: ${percent}% logrado`}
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
