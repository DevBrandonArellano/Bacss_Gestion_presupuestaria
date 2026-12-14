import type * as React from "react";
import { IconBubble } from "@/components/ui/icon-bubble";
import { cn } from "@/lib/utils";

/** Encabezado de un formulario de alta (ocupa todo el ancho de su grilla). */
export function FormHeading({
  icon,
  title,
  description,
  className,
}: {
  icon: React.ReactNode;
  title: string;
  description?: string;
  className?: string;
}) {
  return (
    <div className={cn("flex items-center gap-3 sm:col-span-2", className)}>
      <IconBubble size="sm">{icon}</IconBubble>
      <div className="flex flex-col">
        <h2 className="text-base font-bold tracking-tight">{title}</h2>
        {description ? <p className="text-xs text-muted-foreground">{description}</p> : null}
      </div>
    </div>
  );
}
