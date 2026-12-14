import type { Locale } from "@/lib/i18n/locales";

/**
 * Una sección de textos con sus cuatro idiomas juntos. El español define la
 * forma; TypeScript exige exactamente las mismas claves en los demás (una
 * traducción que falta o sobra no compila). Los textos con `{marcadores}` se
 * interpolan con `interpolate`; los objetos `{ one, other }` son plurales.
 */
export function defineMessages<T extends object>(messages: { es: T } & Record<Exclude<Locale, "es">, NoInfer<T>>): Record<Locale, T> {
  return messages;
}
