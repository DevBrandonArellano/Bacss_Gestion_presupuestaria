import { STATUS_META, STATUS_ORDER } from "@/components/dashboard/status";

export function StatusLegend() {
  return (
    <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-muted-foreground">
      {STATUS_ORDER.map((status) => (
        <span key={status} className="flex items-center gap-1.5 rounded-full px-2.5 py-1 neu-inset-sm">
          <span className="size-2.5 rounded-full" style={{ backgroundColor: STATUS_META[status].colorVar }} aria-hidden />
          {STATUS_META[status].label}
        </span>
      ))}
    </div>
  );
}
