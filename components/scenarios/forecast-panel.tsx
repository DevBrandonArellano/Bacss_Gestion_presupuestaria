"use client";

import { useMemo, useState } from "react";
import {
  AlertTriangle,
  CalendarRange,
  CheckCircle2,
  Target,
} from "lucide-react";
import { ForecastChart } from "@/components/scenarios/forecast-chart";
import { fromCents } from "@/lib/core/money";
import {
  forecast,
  FORECAST_HORIZONS,
  type ForecastBase,
  type ForecastHorizon,
} from "@/lib/core/scenarios/forecast";
import type { ScenarioAdjustments } from "@/lib/core/scenarios/simulate";
import { cn } from "@/lib/utils";
import { useI18n } from "@/components/i18n/i18n-provider";
import { interpolate, plural } from "@/lib/i18n/translate";


/**
 * Proyección del saldo a 3, 6, 9 o 12 meses con los ajustes del escenario
 * (lib/core/scenarios/forecast.ts). Se calcula en el navegador: cambiar un
 * ajuste o el horizonte la actualiza al instante.
 */
export function ForecastPanel({
  base,
  adjustments,
  defaultHorizon = 6,
}: {
  base: ForecastBase;
  adjustments: ScenarioAdjustments;
  defaultHorizon?: ForecastHorizon;
}) {
  const [horizon, setHorizon] = useState<ForecastHorizon>(defaultHorizon);
  const { d, f, locale } = useI18n();
  const t = d.scenarios.forecast;
  const money = (cents: number) => f.money(fromCents(cents));
  const months = (n: number) => plural(locale, t.months, n);
  const result = useMemo(
    () => forecast(base, adjustments, horizon),
    [base, adjustments, horizon],
  );
  const last = result.months[result.months.length - 1];
  const chartData = result.months.map((m) => ({
    tick: f.dayMonth(m.end),
    label: interpolate(t.tooltipLabel, { month: m.month, date: f.dateMedium(m.end) }),
    balance: fromCents(m.balanceCents),
  }));

  return (
    <section
      aria-labelledby="forecast-title"
      className="flex flex-col gap-4 rounded-3xl p-5 neu-inset-sm"
      data-testid="forecast"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-col gap-0.5">
          <h3 id="forecast-title" className="flex items-center gap-2 font-bold">
            <CalendarRange aria-hidden className="size-4 text-primary" />{" "}
            {t.title}
          </h3>
          <p className="text-xs text-muted-foreground">
            {interpolate(t.intro, {
              history:
                base.variable.historyDays < 90
                  ? plural(locale, t.historyDays, base.variable.historyDays)
                  : t.history90,
            })}
          </p>
        </div>
        <div
          role="group"
          aria-label={t.horizon}
          className="grid w-full grid-cols-4 gap-1 rounded-full p-1 neu-inset-sm sm:inline-flex sm:w-auto sm:shrink-0 sm:items-center"
        >
          {FORECAST_HORIZONS.map((h) => (
            <button
              key={h}
              type="button"
              aria-pressed={h === horizon}
              onClick={() => setHorizon(h)}
              className={cn(
                "h-8 whitespace-nowrap rounded-full px-2 text-xs font-semibold transition-all sm:px-3 outline-none focus-visible:ring-2 focus-visible:ring-ring/60",
                h === horizon
                  ? "bg-background text-primary neu-raised-xs"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {h}
              <span className="max-[400px]:sr-only">{t.monthsSuffix}</span>
            </button>
          ))}
        </div>
      </div>

      <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label={t.balanceToday} value={money(base.startBalanceCents)} />
        <Stat
          label={interpolate(t.balanceIn, { months: months(horizon) })}
          value={money(last.balanceCents)}
          testId="forecast-end-balance"
          negative={last.balanceCents < 0}
        />
        <Stat
          label={t.periodIncome}
          value={money(result.totals.incomeCents)}
        />
        <Stat
          label={t.periodExpenses}
          value={money(result.totals.expenseCents)}
        />
      </dl>

      {result.firstNegativeMonth !== null ? (
        <p
          role="status"
          className="flex items-start gap-2 rounded-2xl p-3 text-sm neu-raised-xs"
          data-testid="forecast-warning"
        >
          <AlertTriangle
            aria-hidden
            className="mt-0.5 size-4 shrink-0"
            style={{ color: "var(--color-status-critical)" }}
          />
          <span>
            {base.startBalanceCents < 0 ? (
              <strong>{t.negativeToday}</strong>
            ) : (
              <>
                <strong>{interpolate(t.negativeIn, { month: result.firstNegativeMonth })}</strong>{" "}
                {interpolate(t.negativeDate, { date: f.dateMedium(result.months[result.firstNegativeMonth - 1].end) })}
              </>
            )}{" "}
            {interpolate(t.lowest, { amount: money(result.lowest.balanceCents), month: result.lowest.month })}
          </span>
        </p>
      ) : (
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <CheckCircle2
            aria-hidden
            className="size-4 shrink-0"
            style={{ color: "var(--color-status-good)" }}
          />
          {base.startBalanceCents < 0 ? t.recovers : t.positive}{" "}
          {interpolate(t.lowestLower, { amount: money(result.lowest.balanceCents), month: result.lowest.month })}
        </p>
      )}

      <div>
        <p className="mb-1 text-sm font-semibold">{t.chartTitle}</p>
        <ForecastChart
          data={chartData}
          startBalance={fromCents(base.startBalanceCents)}
        />
      </div>

      <div className="relative overflow-x-auto">
        <table className="w-full min-w-[560px] text-sm">
          <caption className="sr-only">{t.tableCaption}</caption>
          <thead>
            <tr className="text-left text-xs text-muted-foreground">
              <th className="py-2 pr-3 font-semibold">{t.month}</th>
              <th className="py-2 pr-3 text-right font-semibold">{t.income}</th>
              <th className="py-2 pr-3 text-right font-semibold">{t.expenses}</th>
              <th className="py-2 pr-3 text-right font-semibold">{t.net}</th>
              <th className="py-2 text-right font-semibold">{t.balance}</th>
            </tr>
          </thead>
          <tbody className="tabular-nums">
            {result.months.map((m) => (
              <tr key={m.month} className="border-t border-border/50">
                <td className="py-2 pr-3">
                  {interpolate(t.monthN, { month: m.month })}{" "}
                  <span className="text-xs text-muted-foreground">
                    {interpolate(t.atDate, { date: f.dateMedium(m.end) })}
                  </span>
                </td>
                <td
                  className="py-2 pr-3 text-right"
                  title={interpolate(t.split, { scheduled: money(m.recurringIncomeCents), variable: money(m.variableIncomeCents) })}
                >
                  {money(m.incomeCents)}
                </td>
                <td
                  className="py-2 pr-3 text-right"
                  title={interpolate(t.split, { scheduled: money(m.recurringExpenseCents), variable: money(m.variableExpenseCents) })}
                >
                  {money(m.expenseCents)}
                </td>
                <td className="py-2 pr-3 text-right">{money(m.netCents)}</td>
                <td
                  className={cn(
                    "py-2 text-right font-semibold",
                    m.balanceCents < 0 && "text-destructive",
                  )}
                >
                  {money(m.balanceCents)}
                  {m.balanceCents < 0 ? (
                    <span className="sr-only">{t.negative}</span>
                  ) : null}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {result.goals.length > 0 ? (
        <div className="flex flex-col gap-2">
          <p className="flex items-center gap-2 text-sm font-semibold">
            <Target aria-hidden className="size-4 text-primary" /> {t.goalsTitle}
          </p>
          <p className="text-xs text-muted-foreground">
            {interpolate(t.goalsNote, { amount: money(result.monthlyNetAverageCents) })}
          </p>
          <ul
            className="flex flex-col gap-2"
            aria-label={t.goalsList}
          >
            {result.goals.map((goal) => (
              <li
                key={goal.id}
                className="flex flex-wrap items-baseline justify-between gap-2 rounded-2xl p-3 text-sm neu-raised-xs"
              >
                <span className="font-semibold">{goal.name}</span>
                <span className="text-muted-foreground">
                  {interpolate(t.goalRemaining, { amount: money(goal.remainingCents) })}
                  {goal.monthsToReach === null
                    ? t.goalNever
                    : interpolate(t.goalIn, { months: months(goal.monthsToReach) })}
                  {goal.onTime === null
                    ? ""
                    : goal.onTime
                      ? t.goalOnTime
                      : interpolate(t.goalLate, { months: months(goal.monthsLeft ?? 0) })}
                </span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </section>
  );
}

function Stat({
  label,
  value,
  negative = false,
  testId,
}: {
  label: string;
  value: string;
  negative?: boolean;
  testId?: string;
}) {
  return (
    <div className="flex flex-col gap-1 rounded-2xl p-3 neu-raised-xs">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd
        className={cn(
          "text-lg font-extrabold tabular-nums",
          negative && "text-destructive",
        )}
        data-testid={testId}
      >
        {value}
      </dd>
    </div>
  );
}
