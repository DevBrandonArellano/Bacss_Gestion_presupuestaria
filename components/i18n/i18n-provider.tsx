"use client";

import { createContext, useContext, useMemo, type ReactNode } from "react";
import type { Dictionary } from "@/lib/i18n/dictionary";
import { createFormatters, type Formatters } from "@/lib/i18n/format";
import type { Locale } from "@/lib/i18n/locales";

interface I18nValue {
  locale: Locale;
  d: Dictionary;
  f: Formatters;
}

const I18nContext = createContext<I18nValue | null>(null);

/** Entrega a los Client Components el diccionario del idioma activo (solo ese, no los cuatro). */
export function I18nProvider({ locale, dictionary, children }: { locale: Locale; dictionary: Dictionary; children: ReactNode }) {
  const value = useMemo(() => ({ locale, d: dictionary, f: createFormatters(locale) }), [locale, dictionary]);
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nValue {
  const value = useContext(I18nContext);
  if (!value) throw new Error("useI18n necesita estar dentro de <I18nProvider>.");
  return value;
}
