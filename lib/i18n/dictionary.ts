import type { Locale } from "@/lib/i18n/locales";
import { auth } from "@/lib/i18n/messages/auth";
import { common } from "@/lib/i18n/messages/common";
import { errors } from "@/lib/i18n/messages/errors";
import { movements } from "@/lib/i18n/messages/movements";
import { accounts } from "@/lib/i18n/messages/accounts";
import { catalog } from "@/lib/i18n/messages/catalog";
import { insights } from "@/lib/i18n/messages/insights";
import { goals } from "@/lib/i18n/messages/goals";
import { scenarios } from "@/lib/i18n/messages/scenarios";
import { recurring } from "@/lib/i18n/messages/recurring";
import { importer } from "@/lib/i18n/messages/importer";
import { reports } from "@/lib/i18n/messages/reports";
import { audit } from "@/lib/i18n/messages/audit";
import { notifications } from "@/lib/i18n/messages/notifications";
import { organizations } from "@/lib/i18n/messages/organizations";
import { shell } from "@/lib/i18n/messages/shell";

/**
 * Todas las secciones de textos. Solo se importa desde el servidor: el
 * cliente recibe únicamente el diccionario del idioma activo (I18nProvider),
 * así el JavaScript del navegador no carga los cuatro idiomas.
 */
const SECTIONS = {
  common,
  errors,
  shell,
  auth,
  organizations,
  notifications,
  audit,
  reports,
  importer,
  recurring,
  scenarios,
  goals,
  insights,
  catalog,
  accounts,
  movements,
};

export type Dictionary = { [K in keyof typeof SECTIONS]: (typeof SECTIONS)[K]["es"] };

const cache = new Map<Locale, Dictionary>();

export function getDictionary(locale: Locale): Dictionary {
  const cached = cache.get(locale);
  if (cached) return cached;
  const dictionary = Object.fromEntries(Object.entries(SECTIONS).map(([key, section]) => [key, section[locale]])) as Dictionary;
  cache.set(locale, dictionary);
  return dictionary;
}

/** Para la prueba de paridad entre idiomas. */
export const ALL_SECTIONS = SECTIONS;
