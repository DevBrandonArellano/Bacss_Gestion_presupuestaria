import type { CategoryAlert } from "@/lib/data/repositories/insights-repository";

const SEVERITY_STYLE: Record<CategoryAlert["severity"], { label: string; colorVar: string }> = {
  INFO: { label: "Info", colorVar: "var(--color-status-warning)" },
  WARNING: { label: "Advertencia", colorVar: "var(--color-status-serious)" },
  CRITICAL: { label: "Crítica", colorVar: "var(--color-status-critical)" },
};

const TYPE_LABEL: Record<CategoryAlert["type"], string> = {
  THRESHOLD: "Umbral",
  PROJECTION: "Proyección",
  VELOCITY: "Ritmo de gasto",
  IDLE: "Bajo uso",
};

export function AlertsPanel({ alerts }: { alerts: CategoryAlert[] }) {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-lg font-medium">Alertas</h2>

      {alerts.length === 0 ? (
        <p className="rounded-lg border border-border p-4 text-sm text-muted-foreground">
          Todo en orden — no hay alertas activas en tu presupuesto.
        </p>
      ) : (
        <ul className="flex flex-col gap-2">
          {alerts.map((alert, index) => {
            const severity = SEVERITY_STYLE[alert.severity];
            return (
              <li
                key={`${alert.categoryId}-${alert.type}-${index}`}
                className="flex items-start gap-3 rounded-lg border border-border p-3 text-sm"
              >
                <span
                  className="mt-1 size-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: severity.colorVar }}
                  aria-hidden
                />
                <div className="flex flex-col gap-0.5">
                  <span className="text-xs font-medium text-muted-foreground">
                    {severity.label} · {TYPE_LABEL[alert.type]}
                  </span>
                  <p>{alert.message}</p>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
