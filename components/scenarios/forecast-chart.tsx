"use client";

import { CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { AXIS_TICK, NEU_TOOLTIP_LABEL_STYLE, NEU_TOOLTIP_STYLE } from "@/components/dashboard/chart-tooltip-style";
import { useI18n } from "@/components/i18n/i18n-provider";

export interface ForecastChartPoint {
  /** Etiqueta corta del eje (fin de la ventana, p. ej. "5 ene"). */
  tick: string;
  /** Etiqueta del tooltip (p. ej. "Mes 1 · al 5 ene 2027"). */
  label: string;
  balance: number;
}

/**
 * Saldo proyectado al cierre de cada mes: una sola serie (sin leyenda, el
 * título la nombra), línea de 2px con marcadores de 8px y una referencia en 0
 * para ver cuándo el saldo pasaría a negativo. La tabla de abajo es la vista
 * accesible de los mismos datos.
 */
export function ForecastChart({ data, startBalance }: { data: ForecastChartPoint[]; startBalance: number }) {
  const { d, f } = useI18n();
  const t = d.scenarios.forecast;
  const points = [{ tick: t.today, label: t.today, balance: startBalance }, ...data];
  return (
    <ResponsiveContainer width="100%" height={260}>
      <LineChart data={points} margin={{ top: 12, right: 12, left: 0, bottom: 0 }}>
        <CartesianGrid vertical={false} stroke="var(--color-border)" strokeDasharray="4 6" />
        <XAxis dataKey="tick" tick={AXIS_TICK} axisLine={false} tickLine={false} interval="preserveStartEnd" />
        <YAxis tick={AXIS_TICK} axisLine={false} tickLine={false} tickFormatter={f.moneyShort} width={64} />
        <ReferenceLine y={0} stroke="var(--color-muted-foreground)" strokeDasharray="3 3" />
        <Tooltip
          cursor={{ stroke: "var(--color-muted-foreground)", strokeWidth: 1 }}
          formatter={(value) => [f.money(Number(value)), t.chartTitle]}
          labelFormatter={(_, payload) => payload?.[0]?.payload?.label ?? ""}
          contentStyle={NEU_TOOLTIP_STYLE}
          labelStyle={NEU_TOOLTIP_LABEL_STYLE}
        />
        <Line
          type="monotone"
          dataKey="balance"
          name={t.chartTitle}
          stroke="var(--color-chart-1)"
          strokeWidth={2}
          dot={{ r: 4, strokeWidth: 2, stroke: "var(--color-background)", fill: "var(--color-chart-1)" }}
          activeDot={{ r: 6, strokeWidth: 2, stroke: "var(--color-background)" }}
          isAnimationActive={false}
        />
      </LineChart>
    </ResponsiveContainer>
  );
}
