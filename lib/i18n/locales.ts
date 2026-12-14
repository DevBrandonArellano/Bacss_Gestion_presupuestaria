/** Idiomas de la interfaz. El español es el original y el valor por defecto. */
export const LOCALES = ["es", "en", "fr", "pt"] as const;
export type Locale = (typeof LOCALES)[number];

export const DEFAULT_LOCALE: Locale = "es";
/** Cookie con la elección de la persona (la primera vez se deduce del navegador). */
export const LOCALE_COOKIE = "locale";

/** Cada idioma se nombra en sí mismo, para que cualquiera encuentre el suyo. */
export const LOCALE_LABELS: Record<Locale, string> = { es: "Español", en: "English", fr: "Français", pt: "Português" };

/** Etiqueta BCP 47 para Intl (fechas, números, plurales). */
export const INTL_TAG: Record<Locale, string> = { es: "es", en: "en-US", fr: "fr-FR", pt: "pt-BR" };

export function isLocale(value: unknown): value is Locale {
  return typeof value === "string" && (LOCALES as readonly string[]).includes(value);
}

/** Primer idioma soportado de `Accept-Language`, respetando los pesos `q`. */
export function matchLocale(acceptLanguage: string | null | undefined): Locale {
  if (!acceptLanguage) return DEFAULT_LOCALE;
  const ranked = acceptLanguage
    .split(",")
    .map((part, index) => {
      const [tag, ...params] = part.trim().split(";");
      const q = params.map((p) => p.trim()).find((p) => p.startsWith("q="));
      const weight = q ? Number(q.slice(2)) : 1;
      return { language: tag.toLowerCase().split("-")[0], weight: Number.isFinite(weight) ? weight : 0, index };
    })
    .filter((entry) => entry.language && entry.weight > 0)
    .sort((a, b) => b.weight - a.weight || a.index - b.index);
  const found = ranked.find((entry) => isLocale(entry.language));
  return found ? (found.language as Locale) : DEFAULT_LOCALE;
}
