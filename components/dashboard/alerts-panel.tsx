import { AlertTriangle, BellRing, CheckCircle2, Info, OctagonAlert } from "lucide-react";
import { EmptyState } from "@/components/ui/empty-state";
import { IconBubble } from "@/components/ui/icon-bubble";
import type { CategoryAlert } from "@/lib/data/repositories/insights-repository";
import { alertText } from "@/lib/i18n/insights";
import { getI18n } from "@/lib/i18n/server";

const SEVERITY_STYLE: Record<CategoryAlert["severity"], { colorVar: string; icon: typeof Info }> = {
  INFO: { colorVar: "var(--color-status-warning)", icon: Info },
  WARNING: { colorVar: "var(--color-status-serious)", icon: AlertTriangle },
  CRITICAL: { colorVar: "var(--color-status-critical)", icon: OctagonAlert },
};

export async function AlertsPanel({ alerts }: { alerts: CategoryAlert[] }) {
  const i18n = await getI18n();
  const { d } = i18n;
  return (
    <section className="flex flex-col gap-4 rounded-3xl p-5 neu-raised sm:p-6">
      <div className="flex items-center gap-3">
        <IconBubble size="sm">
          <BellRing />
        </IconBubble>
        <h2 className="text-base font-bold tracking-tight">{d.insights.dashboard.alertsTitle}</h2>
        {alerts.length > 0 ? (
          <span className="ml-auto rounded-full px-2.5 py-0.5 text-xs font-bold text-primary tabular-nums neu-inset-sm">
            {alerts.length}
          </span>
        ) : null}
      </div>

      {alerts.length === 0 ? (
        <EmptyState icon={<CheckCircle2 />}>{d.insights.dashboard.alertsEmpty}</EmptyState>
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
                    {d.insights.severity[alert.severity]} · {d.insights.alertTypes[alert.type]}
                  </span>
                  <p className="leading-relaxed">{alertText(i18n, alert)}</p>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
