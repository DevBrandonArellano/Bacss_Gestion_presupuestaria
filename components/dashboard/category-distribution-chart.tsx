"use client";

import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useI18n } from "@/components/i18n/i18n-provider";
import { AXIS_TICK, NEU_TOOLTIP_LABEL_STYLE, NEU_TOOLTIP_STYLE } from "@/components/dashboard/chart-tooltip-style";
import { STATUS_META, type CategoryStatusKey } from "@/components/dashboard/status";

interface CategoryDistributionChartProps {
  data: { categoryName: string; spent: number; status: CategoryStatusKey }[];
}

export function CategoryDistributionChart({ data }: CategoryDistributionChartProps) {
  const sorted = [...data].sort((a, b) => b.spent - a.spent);
  const { d, f } = useI18n();
  const t = d.insights.dashboard;

  return (
    <ResponsiveContainer width="100%" height={280}>
      <BarChart data={sorted} layout="vertical" margin={{ top: 8, right: 24, left: 8, bottom: 0 }}>
        <CartesianGrid horizontal={false} stroke="var(--color-border)" strokeDasharray="4 6" />
        <XAxis type="number" tick={AXIS_TICK} axisLine={false} tickLine={false} tickFormatter={f.moneyShort} />
        <YAxis type="category" dataKey="categoryName" width={100} tick={AXIS_TICK} axisLine={false} tickLine={false} />
        <Tooltip
          cursor={{ fill: "var(--color-muted)", opacity: 0.6 }}
          formatter={(value) => f.moneyShort(Number(value))}
          contentStyle={NEU_TOOLTIP_STYLE}
          labelStyle={NEU_TOOLTIP_LABEL_STYLE}
        />
        <Bar dataKey="spent" name={t.spentSeries} radius={[0, 6, 6, 0]} maxBarSize={18}>
          {sorted.map((entry) => (
            <Cell key={entry.categoryName} fill={STATUS_META[entry.status].colorVar} />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}
