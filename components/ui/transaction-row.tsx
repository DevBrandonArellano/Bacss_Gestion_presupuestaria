import type * as React from "react";
import { IconBubble } from "@/components/ui/icon-bubble";

/** Contenido de una fila de movimiento: ícono, título, detalle y monto a la derecha. */
export function TransactionRow({
  icon,
  iconColor,
  title,
  meta,
  amount,
  amountColor,
  amountMeta,
}: {
  icon: React.ReactNode;
  iconColor?: string;
  title: React.ReactNode;
  meta: React.ReactNode;
  amount: string;
  amountColor?: string;
  /** Texto pequeño bajo el monto (p. ej. el saldo corrido). */
  amountMeta?: React.ReactNode;
}) {
  return (
    <div className="flex items-center gap-4 rounded-2xl p-2.5 text-sm">
      <IconBubble size="sm" color={iconColor}>
        {icon}
      </IconBubble>
      <div className="flex min-w-0 flex-1 flex-col">
        <p className="truncate font-bold">{title}</p>
        <p className="truncate text-xs text-muted-foreground">{meta}</p>
      </div>
      <div className="flex shrink-0 flex-col items-end">
        <span className="font-extrabold tabular-nums" style={amountColor ? { color: amountColor } : undefined}>
          {amount}
        </span>
        {amountMeta ? <span className="text-xs tabular-nums text-muted-foreground">{amountMeta}</span> : null}
      </div>
    </div>
  );
}
