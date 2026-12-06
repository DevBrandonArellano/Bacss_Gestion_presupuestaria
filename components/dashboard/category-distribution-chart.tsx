"use client";

import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { AXIS_TICK, NEU_TOOLTIP_LABEL_STYLE, NEU_TOOLTIP_STYLE } from "@/components/dashboard/chart-tooltip-style";
import { STATUS_META, type CategoryStatusKey } from "@/components/dashboard/status";

interface CategoryDistributionChartProps {
  data: { categoryName: string; spent: number; status: CategoryStatusKey }[];
}

function formatMoney(value: number): string {
  return `$${value.toLocaleString("en-US", { maximumFractionDigits: 0 })}`;
}

export function CategoryDistributionChart({ data }: CategoryDistributionChartProps) {
  const sorted = [...data].sort((a, b) => b.spent - a.spent);

  return (
    <ResponsiveContainer width="100%" height={280}>
      <BarChart data={sorted} layout="vertical" margin={{ top: 8, right: 24, left: 8, bottom: 0 }}>
        <CartesianGrid horizontal={false} stroke="var(--color-border)" strokeDasharray="4 6" />
        <XAxis type="number" tick={AXIS_TICK} axisLine={false} tickLine={false} tickFormatter={formatMoney} />
        <YAxis type="category" dataKey="categoryName" width={100} tick={AXIS_TICK} axisLine={false} tickLine={false} />
        <Tooltip
          cursor={{ fill: "var(--color-muted)", opacity: 0.6 }}
          formatter={(value) => formatMoney(Number(value))}
          contentStyle={NEU_TOOLTIP_STYLE}
          labelStyle={NEU_TOOLTIP_LABEL_STYLE}
        />
        <Bar dataKey="spent" name="Gastado" radius={[0, 6, 6, 0]} maxBarSize={18}>
          {sorted.map((entry) => (
            <Cell key={entry.categoryName} fill={STATUS_META[entry.status].colorVar} />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}
