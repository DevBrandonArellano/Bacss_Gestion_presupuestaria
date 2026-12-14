import { isDomainError, isRuleKey, type RuleKey } from "@/lib/data/errors";
import { DEFAULT_LOCALE } from "@/lib/i18n/locales";
import { getLocaleOr, i18nFor } from "@/lib/i18n/server";

export interface ActionState {
  error?: string;
  success?: boolean;
}

/**
 * Mensaje de error para devolver desde una Server Action, en el idioma de
 * quien la llama: los errores de dominio (pensados para el usuario) se
 * traducen; cualquier otro (Prisma, red, bugs) se registra en el servidor y se
 * reemplaza por un mensaje genérico, para no filtrar detalles internos.
 * `fallback` es ese mensaje en español; en los demás idiomas se usa el aviso
 * genérico `errors.failed`.
 */
export async function actionError(error: unknown, fallback: string): Promise<ActionState> {
  const i18n = i18nFor(await getLocaleOr(DEFAULT_LOCALE));
  if (isDomainError(error)) return { error: error.translate(i18n) };
  console.error(error);
  return { error: i18n.locale === "es" ? fallback : i18n.d.errors.failed };
}

/**
 * Primer mensaje de validación de Zod. Los esquemas escriben sus mensajes como
 * claves de `errors.rules` ("selectAccount"); una clave desconocida cae en
 * "Datos inválidos".
 */
export async function validationError(issues: { message: string }[]): Promise<ActionState> {
  const { d } = i18nFor(await getLocaleOr(DEFAULT_LOCALE));
  const key = issues[0]?.message;
  return { error: isRuleKey(key) ? d.errors.rules[key] : d.common.invalidData };
}

/** Error de validación propio (fuera de Zod), traducido. */
export async function ruleError(key: RuleKey): Promise<ActionState> {
  const { d } = i18nFor(await getLocaleOr(DEFAULT_LOCALE));
  return { error: d.errors.rules[key] };
}
