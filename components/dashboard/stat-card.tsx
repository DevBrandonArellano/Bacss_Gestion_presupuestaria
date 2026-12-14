import type * as React from "react";
import { ProgressRing } from "@/components/dashboard/progress-ring";
import { IconBubble } from "@/components/ui/icon-bubble";

interface StatCardProps {
  label: string;
  value: string;
  hint?: string;
  icon?: React.ReactNode;
  /** Color del ícono/acento (p. ej. el de un estado). */
  color?: string;
  /** 0–100: dibuja un anillo de progreso en vez del ícono. */
  progress?: number;
}

// Contrato con e2e/support/helpers.ts → statCard(): la raíz es `div.rounded-lg.border`
// y el valor un `span.text-2xl`. El radio grande va inline para no romper ese selector.
export function StatCard({ label, value, hint, icon, color, progress }: StatCardProps) {
  return (
    <div
      className="flex items-center justify-between gap-3 rounded-lg border border-transparent bg-card p-5 neu-raised transition-transform duration-200 hover:-translate-y-0.5"
      style={{ borderRadius: "1.5rem" }}
    >
      <div className="flex min-w-0 flex-col gap-1">
        <span className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">{label}</span>
        <span className="truncate text-2xl font-extrabold tracking-tight tabular-nums">{value}</span>
        {hint ? <span className="text-xs text-muted-foreground">{hint}</span> : null}
      </div>
      {progress !== undefined ? (
        <ProgressRing value={progress} color={color ?? "var(--color-primary)"} />
      ) : icon ? (
        <IconBubble color={color}>{icon}</IconBubble>
      ) : null}
    </div>
  );
}
