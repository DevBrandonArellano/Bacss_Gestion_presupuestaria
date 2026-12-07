"use client";

import { useId, useRef } from "react";
import { Languages } from "lucide-react";
import { useI18n } from "@/components/i18n/i18n-provider";
import { setLocaleAction } from "@/lib/data/i18n/actions";
import { LOCALE_LABELS, LOCALES } from "@/lib/i18n/locales";
import { cn } from "@/lib/utils";

/**
 * Selector de idioma: cambia al elegir (sin botón). Cada idioma aparece con su
 * propio nombre (English, Français…) y con `lang`, para que un lector de
 * pantalla lo pronuncie bien.
 */
export function LanguageSelect({ className }: { className?: string }) {
  const { locale, d } = useI18n();
  const formRef = useRef<HTMLFormElement>(null);
  // Hay un selector en la barra lateral (móvil) y otro en la cabecera: cada uno con su id.
  const id = useId();

  return (
    <form ref={formRef} action={setLocaleAction} className={cn("relative inline-flex items-center", className)}>
      <Languages aria-hidden className="pointer-events-none absolute left-3 size-4 text-muted-foreground" />
      <label htmlFor={id} className="sr-only">
        {d.shell.language.label}
      </label>
      <select
        id={id}
        name="locale"
        defaultValue={locale}
        key={locale}
        title={d.shell.language.label}
        onChange={() => formRef.current?.requestSubmit()}
        data-testid="language-select"
        className="h-10 cursor-pointer appearance-none rounded-full bg-background py-2 pr-4 pl-9 text-sm font-semibold neu-raised-sm outline-none focus-visible:ring-2 focus-visible:ring-ring/60"
      >
        {LOCALES.map((value) => (
          <option key={value} value={value} lang={value}>
            {LOCALE_LABELS[value]}
          </option>
        ))}
      </select>
    </form>
  );
}
