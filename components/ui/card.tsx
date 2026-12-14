import * as React from "react";

import { cn } from "@/lib/utils";

/**
 * Superficie neumórfica elevada. Usa `rounded-3xl` (no `rounded-lg`) a propósito:
 * el helper `statCard` de e2e/ ubica las StatCard por `div.rounded-lg.border`,
 * y una tarjeta contenedora con esas clases la volvería ambigua.
 */
function Card({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="card"
      className={cn("rounded-3xl bg-card p-5 text-card-foreground neu-raised sm:p-6", className)}
      {...props}
    />
  );
}

function CardHeader({ className, ...props }: React.ComponentProps<"div">) {
  return <div data-slot="card-header" className={cn("mb-4 flex items-start justify-between gap-3", className)} {...props} />;
}

function CardTitle({ className, ...props }: React.ComponentProps<"h2">) {
  return <h2 data-slot="card-title" className={cn("text-base font-bold tracking-tight", className)} {...props} />;
}

function CardDescription({ className, ...props }: React.ComponentProps<"p">) {
  return <p data-slot="card-description" className={cn("text-xs text-muted-foreground", className)} {...props} />;
}

export { Card, CardDescription, CardHeader, CardTitle };
