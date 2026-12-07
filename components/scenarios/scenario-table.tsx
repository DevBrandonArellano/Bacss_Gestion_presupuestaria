import { STATUS_META } from "@/components/dashboard/status";
import type { ScenarioResult } from "@/lib/core/scenarios/simulate";
import { formatMoney } from "@/lib/format";

const money = (cents: number) => formatMoney(cents / 100);

function StatusPill({ status }: { status: keyof typeof STATUS_META }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-bold">
      <span aria-hidden className="size-2 rounded-full" style={{ background: STATUS_META[status].colorVar }} />
      {STATUS_META[status].label}
    </span>
  );
}

/** Comparación por categoría: estado y proyección hoy frente al escenario. */
export function ScenarioTable({ result, caption }: { result: ScenarioResult; caption: string }) {
  const { base, scenario } = result.totals;
  return (
    <div className="flex flex-col gap-4">
      <dl className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {(
          [
            ["Ingreso del período", base.incomeCents, scenario.incomeCents],
            ["Gasto proyectado al cierre", base.projectedCents, scenario.projectedCents],
            ["Saldo proyectado", base.projectedBalanceCents, scenario.projectedBalanceCents],
          ] as const
        ).map(([label, now, then]) => (
          <div key={label} className="flex flex-col gap-1 rounded-2xl p-4 neu-inset-sm">
            <dt className="text-xs font-semibold text-muted-foreground">{label}</dt>
            <dd className="text-lg font-extrabold tabular-nums">{money(then)}</dd>
            <dd className="text-xs text-muted-foreground tabular-nums">Hoy: {money(now)}</dd>
          </div>
        ))}
      </dl>
      <div className="relative overflow-x-auto">
        <table className="w-full min-w-[560px] border-separate border-spacing-y-1.5 text-sm">
          <caption className="sr-only">{caption}</caption>
          <thead>
            <tr className="text-left text-xs font-semibold text-muted-foreground">
              <th className="px-3">Categoría</th>
              <th className="px-3 text-right">Presupuesto</th>
              <th className="px-3 text-right">Proyección</th>
              <th className="px-3">Hoy</th>
              <th className="px-3">En el escenario</th>
            </tr>
          </thead>
          <tbody>
            {result.categories.map((row) => (
              <tr key={row.categoryId} data-category={row.name} className="neu-inset-sm [&>*:first-child]:rounded-l-xl [&>*:last-child]:rounded-r-xl">
                <td className="px-3 py-2 font-semibold">{row.name}</td>
                <td className="px-3 py-2 text-right tabular-nums">{money(row.scenario.budgetedCents)}</td>
                <td className="px-3 py-2 text-right tabular-nums">{money(row.scenario.projectedCents)}</td>
                <td className="px-3 py-2">
                  <StatusPill status={row.base.status} />
                </td>
                <td className="px-3 py-2" data-testid={`scenario-status-${row.name}`}>
                  <StatusPill status={row.scenario.status} />
                  {row.alerts.length > 0 ? (
                    <span className="block text-xs text-muted-foreground">{row.alerts.map((a) => a.message).join(" ")}</span>
                  ) : null}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
