import type * as React from "react";

import { cn } from "@/lib/utils";

const SIZES = {
  sm: "size-9 [&_svg]:size-4",
  md: "size-11 [&_svg]:size-5",
  lg: "size-14 [&_svg]:size-6",
} as const;

/** Burbuja circular hundida que aloja un ícono; `color` tiñe el ícono (p. ej. un estado). */
export function IconBubble({
  children,
  size = "md",
  color,
  className,
}: {
  children: React.ReactNode;
  size?: keyof typeof SIZES;
  color?: string;
  className?: string;
}) {
  return (
    <span
      aria-hidden
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-full bg-background text-primary neu-inset-sm",
        SIZES[size],
        className,
      )}
      style={color ? { color } : undefined}
    >
      {children}
    </span>
  );
}
