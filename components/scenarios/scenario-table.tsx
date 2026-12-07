"use client";

import { STATUS_META } from "@/components/dashboard/status";
import { useI18n } from "@/components/i18n/i18n-provider";
import type { ScenarioResult } from "@/lib/core/scenarios/simulate";
import { alertText } from "@/lib/i18n/insights";
import { interpolate } from "@/lib/i18n/translate";

function StatusPill({ status }: { status: keyof typeof STATUS_META }) {
  const { d } = useI18n();
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-bold">
      <span aria-hidden className="size-2 rounded-full" style={{ background: STATUS_META[status].colorVar }} />
      {d.insights.status[status]}
    </span>
  );
}

/** Comparación por categoría: estado y proyección hoy frente al escenario. */
export function ScenarioTable({ result, caption }: { result: ScenarioResult; caption: string }) {
  const { base, scenario } = result.totals;
  const i18n = useI18n();
  const t = i18n.d.scenarios.table;
  const money = (cents: number) => i18n.f.money(cents / 100);
  return (
    <div className="flex flex-col gap-4">
      <dl className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {(
          [
            [t.income, base.incomeCents, scenario.incomeCents],
            [t.projected, base.projectedCents, scenario.projectedCents],
            [t.balance, base.projectedBalanceCents, scenario.projectedBalanceCents],
          ] as const
        ).map(([label, now, then]) => (
          <div key={label} className="flex flex-col gap-1 rounded-2xl p-4 neu-inset-sm">
            <dt className="text-xs font-semibold text-muted-foreground">{label}</dt>
            <dd className="text-lg font-extrabold tabular-nums">{money(then)}</dd>
            <dd className="text-xs text-muted-foreground tabular-nums">{interpolate(t.today, { amount: money(now) })}</dd>
          </div>
        ))}
      </dl>
      <div className="relative overflow-x-auto">
        <table className="w-full min-w-[560px] border-separate border-spacing-y-1.5 text-sm">
          <caption className="sr-only">{caption}</caption>
          <thead>
            <tr className="text-left text-xs font-semibold text-muted-foreground">
              <th className="px-3">{t.category}</th>
              <th className="px-3 text-right">{t.budget}</th>
              <th className="px-3 text-right">{t.projection}</th>
              <th className="px-3">{t.now}</th>
              <th className="px-3">{t.inScenario}</th>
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
                    <span className="block text-xs text-muted-foreground">{row.alerts.map((a) => alertText(i18n, a)).join(" ")}</span>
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
