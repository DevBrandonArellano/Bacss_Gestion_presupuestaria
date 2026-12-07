import { INTL_TAG, type Locale } from "@/lib/i18n/locales";

export type Params = Record<string, string | number>;
/** Texto con formas de plural (`{count}` se reemplaza por el número). */
export interface PluralForms {
  one: string;
  other: string;
}

/** Reemplaza `{clave}` por su valor; una clave sin valor queda tal cual (se nota en pantalla). */
export function interpolate(template: string, params: Params = {}): string {
  return template.replace(/\{(\w+)\}/g, (match, key: string) => (key in params ? String(params[key]) : match));
}

const rules = new Map<Locale, Intl.PluralRules>();

/** Forma singular o plural según las reglas del idioma (en francés 0 es singular). */
export function plural(locale: Locale, forms: PluralForms, count: number, params: Params = {}): string {
  let rule = rules.get(locale);
  if (!rule) {
    rule = new Intl.PluralRules(INTL_TAG[locale]);
    rules.set(locale, rule);
  }
  return interpolate(rule.select(count) === "one" ? forms.one : forms.other, { ...params, count });
}
