import type * as React from "react";
import { IconBubble } from "@/components/ui/icon-bubble";
import { cn } from "@/lib/utils";

/** Estado vacío hundido en la superficie (contrasta con las tarjetas elevadas). */
export function EmptyState({
  icon,
  children,
  className,
}: {
  icon?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex items-center gap-4 rounded-2xl p-5 text-sm text-muted-foreground neu-inset-sm", className)}>
      {icon ? <IconBubble size="sm">{icon}</IconBubble> : null}
      <div className="flex-1">{children}</div>
    </div>
  );
}
