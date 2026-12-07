"use client";

import { useSyncExternalStore } from "react";
import { Monitor, Moon, Sun, type LucideIcon } from "lucide-react";
import { useTheme } from "next-themes";
import { useI18n } from "@/components/i18n/i18n-provider";
import { cn } from "@/lib/utils";

const OPTIONS: { value: "light" | "dark" | "system"; icon: LucideIcon }[] = [
  { value: "light", icon: Sun },
  { value: "dark", icon: Moon },
  { value: "system", icon: Monitor },
];

const subscribe = () => () => {};

/**
 * Selector de tema Claro / Oscuro / Sistema (control segmentado, la opción
 * activa queda hundida). El servidor no conoce el tema guardado: hasta montar
 * en el cliente ninguna opción se marca, así el HTML del servidor y el primer
 * render del cliente coinciden (sin error de hidratación).
 */
export function ThemeToggle() {
  const { theme, setTheme } = useTheme();
  const { d } = useI18n();
  const mounted = useSyncExternalStore(subscribe, () => true, () => false);
  const active = mounted ? (theme ?? "system") : null;

  return (
    <div role="group" aria-label={d.shell.theme.group} className="inline-flex items-center gap-1 rounded-full p-1 neu-inset-sm">
      {OPTIONS.map(({ value, icon: Icon }) => {
        const selected = active === value;
        const label = d.shell.theme[value];
        return (
          <button
            key={value}
            type="button"
            aria-pressed={selected}
            title={label}
            onClick={() => setTheme(value)}
            className={cn(
              "inline-flex h-8 items-center gap-1.5 rounded-full px-2 text-xs sm:px-2.5 font-semibold transition-all outline-none focus-visible:ring-2 focus-visible:ring-ring/60",
              selected ? "bg-background text-primary neu-raised-xs" : "text-muted-foreground hover:text-foreground",
            )}
          >
            <Icon className="size-4" aria-hidden />
            <span className="sr-only xl:not-sr-only">{label}</span>
          </button>
        );
      })}
    </div>
  );
}
