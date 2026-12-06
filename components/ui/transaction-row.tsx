import type * as React from "react";
import { IconBubble } from "@/components/ui/icon-bubble";

/** Fila de una lista de movimientos: ícono, título, detalle y monto a la derecha. */
export function TransactionRow({
  icon,
  iconColor,
  title,
  meta,
  amount,
  amountColor,
}: {
  icon: React.ReactNode;
  iconColor?: string;
  title: React.ReactNode;
  meta: React.ReactNode;
  amount: string;
  amountColor?: string;
}) {
  return (
    <li className="flex items-center gap-4 rounded-2xl p-3.5 text-sm transition-shadow hover:neu-raised-xs">
      <IconBubble size="sm" color={iconColor}>
        {icon}
      </IconBubble>
      <div className="flex min-w-0 flex-1 flex-col">
        <p className="truncate font-bold">{title}</p>
        <p className="truncate text-xs text-muted-foreground">{meta}</p>
      </div>
      <span className="font-extrabold tabular-nums" style={amountColor ? { color: amountColor } : undefined}>
        {amount}
      </span>
    </li>
  );
}
