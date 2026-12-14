"use client";

import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useI18n } from "@/components/i18n/i18n-provider";
import { AXIS_TICK, NEU_TOOLTIP_LABEL_STYLE, NEU_TOOLTIP_STYLE } from "@/components/dashboard/chart-tooltip-style";

interface BudgetVsSpentChartProps {
  data: { categoryName: string; budgeted: number; spent: number }[];
}

export function BudgetVsSpentChart({ data }: BudgetVsSpentChartProps) {
  const { d, f } = useI18n();
  const t = d.insights.dashboard;
  return (
    <ResponsiveContainer width="100%" height={280}>
      <BarChart data={data} barGap={4} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
        <CartesianGrid vertical={false} stroke="var(--color-border)" strokeDasharray="4 6" />
        <XAxis dataKey="categoryName" tick={AXIS_TICK} axisLine={false} tickLine={false} />
        <YAxis tick={AXIS_TICK} axisLine={false} tickLine={false} tickFormatter={f.moneyShort} />
        <Tooltip
          cursor={{ fill: "var(--color-muted)", opacity: 0.6 }}
          formatter={(value) => f.moneyShort(Number(value))}
          contentStyle={NEU_TOOLTIP_STYLE}
          labelStyle={NEU_TOOLTIP_LABEL_STYLE}
        />
        <Legend wrapperStyle={{ fontSize: 12, paddingTop: 8 }} iconType="circle" />
        <Bar dataKey="budgeted" name={t.budgeted} fill="var(--color-chart-1)" radius={[6, 6, 0, 0]} maxBarSize={22} />
        <Bar dataKey="spent" name={t.spentSeries} fill="var(--color-chart-2)" radius={[6, 6, 0, 0]} maxBarSize={22} />
      </BarChart>
    </ResponsiveContainer>
  );
}
