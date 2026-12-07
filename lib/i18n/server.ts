import { cache } from "react";
import { cookies, headers } from "next/headers";
import { getDictionary, type Dictionary } from "@/lib/i18n/dictionary";
import { createFormatters, type Formatters } from "@/lib/i18n/format";
import { isLocale, LOCALE_COOKIE, matchLocale, type Locale } from "@/lib/i18n/locales";

/** Idioma de la petición: la elección guardada en la cookie o, si no hay, el del navegador. */
export const getLocale = cache(async (): Promise<Locale> => {
  const chosen = (await cookies()).get(LOCALE_COOKIE)?.value;
  if (isLocale(chosen)) return chosen;
  return matchLocale((await headers()).get("accept-language"));
});

/**
 * Como `getLocale`, pero sin fallar fuera de una petición de Next (cron,
 * scripts, tests): ahí devuelve `fallback`.
 */
export async function getLocaleOr(fallback: Locale): Promise<Locale> {
  try {
    return await getLocale();
  } catch {
    return fallback;
  }
}

export interface I18n {
  locale: Locale;
  d: Dictionary;
  f: Formatters;
}

export function i18nFor(locale: Locale): I18n {
  return { locale, d: getDictionary(locale), f: createFormatters(locale) };
}

/** Textos y formatos del idioma de la petición (páginas, layouts, Server Actions, route handlers). */
export async function getI18n(): Promise<I18n> {
  return i18nFor(await getLocale());
}
