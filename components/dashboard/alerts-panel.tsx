import { AlertTriangle, BellRing, CheckCircle2, Info, OctagonAlert } from "lucide-react";
import { EmptyState } from "@/components/ui/empty-state";
import { IconBubble } from "@/components/ui/icon-bubble";
import type { CategoryAlert } from "@/lib/data/repositories/insights-repository";

const SEVERITY_STYLE: Record<CategoryAlert["severity"], { label: string; colorVar: string; icon: typeof Info }> = {
  INFO: { label: "Info", colorVar: "var(--color-status-warning)", icon: Info },
  WARNING: { label: "Advertencia", colorVar: "var(--color-status-serious)", icon: AlertTriangle },
  CRITICAL: { label: "Crítica", colorVar: "var(--color-status-critical)", icon: OctagonAlert },
};

const TYPE_LABEL: Record<CategoryAlert["type"], string> = {
  THRESHOLD: "Umbral",
  PROJECTION: "Proyección",
  VELOCITY: "Ritmo de gasto",
  IDLE: "Bajo uso",
};

export function AlertsPanel({ alerts }: { alerts: CategoryAlert[] }) {
  return (
    <section className="flex flex-col gap-4 rounded-3xl p-5 neu-raised sm:p-6">
      <div className="flex items-center gap-3">
        <IconBubble size="sm">
          <BellRing />
        </IconBubble>
        <h2 className="text-base font-bold tracking-tight">Alertas</h2>
        {alerts.length > 0 ? (
          <span className="ml-auto rounded-full px-2.5 py-0.5 text-xs font-bold text-primary tabular-nums neu-inset-sm">
            {alerts.length}
          </span>
        ) : null}
      </div>

      {alerts.length === 0 ? (
        <EmptyState icon={<CheckCircle2 />}>Todo en orden — no hay alertas activas en tu presupuesto.</EmptyState>
      ) : (
        <ul className="flex flex-col gap-3">
          {alerts.map((alert, index) => {
            const severity = SEVERITY_STYLE[alert.severity];
            const Icon = severity.icon;
            return (
              <li
                key={`${alert.categoryId}-${alert.type}-${index}`}
                className="flex items-start gap-3 rounded-2xl p-3.5 text-sm neu-inset-sm"
              >
                <IconBubble size="sm" color={severity.colorVar} className="neu-raised-xs">
                  <Icon />
                </IconBubble>
                <div className="flex flex-col gap-0.5">
                  <span className="text-xs font-bold" style={{ color: severity.colorVar }}>
                    {severity.label} · {TYPE_LABEL[alert.type]}
                  </span>
                  <p className="leading-relaxed">{alert.message}</p>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
