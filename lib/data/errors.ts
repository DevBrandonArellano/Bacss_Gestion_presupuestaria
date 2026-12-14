/**
 * Errores de dominio de la capa de datos. Son seguros para mostrarse al
 * usuario: guardan una clave de `errors` (lib/i18n/messages/errors.ts) y sus
 * parámetros, y `translateDomainError` los traduce al idioma de quien hace la
 * petición. `message` queda en español (logs y tests).
 */
import type { Cents } from "@/lib/core/money";
import type { Role } from "@/lib/core/permissions";
import { createFormatters } from "@/lib/i18n/format";
import type { I18n } from "@/lib/i18n/server";
import { common } from "@/lib/i18n/messages/common";
import { errors } from "@/lib/i18n/messages/errors";
import { interpolate } from "@/lib/i18n/translate";

type ErrorMessages = (typeof errors)["es"];
export type NotFoundKey = keyof ErrorMessages["notFound"];
export type RuleKey = keyof ErrorMessages["rules"];

/** Un parámetro de un mensaje: texto, número, un monto en centavos o un rol (ambos se dicen según el idioma). */
export type ErrorParam = string | number | { cents: Cents } | { role: Role };
export type ErrorParams = Record<string, ErrorParam>;

interface Renderers {
  money: (amount: number) => string;
  roles: Record<Role, string>;
}

function render(template: string, params: ErrorParams | undefined, { money, roles }: Renderers): string {
  if (!params) return template;
  const plain: Record<string, string | number> = {};
  for (const [name, value] of Object.entries(params)) plain[name] = typeof value !== "object" ? value : "cents" in value ? money(value.cents / 100) : roles[value.role];
  return interpolate(template, plain);
}

const ES: Renderers = { money: createFormatters("es").money, roles: common.es.roles };

abstract class DomainError extends Error {
  protected constructor(
    readonly section: "notFound" | "rules",
    readonly key: string,
    readonly params?: ErrorParams,
  ) {
    const template = (errors.es[section] as Record<string, string>)[key];
    super(render(template, params, ES));
  }

  /** El mensaje en el idioma de `i18n`. */
  translate({ d, f }: Pick<I18n, "d" | "f">): string {
    const template = (d.errors[this.section] as Record<string, string>)[this.key];
    return render(template, this.params, { money: f.money, roles: d.common.roles });
  }
}

/** El registro no existe o pertenece a otra organización (no se distingue a propósito). */
export class RecordNotFoundError extends DomainError {
  constructor(entity: NotFoundKey) {
    super("notFound", entity);
    this.name = "RecordNotFoundError";
  }
}

/** Un id referenciado (cuenta, categoría…) no pertenece a la organización o no es válido para el uso. */
export class OwnershipError extends DomainError {
  constructor(key: RuleKey, params?: ErrorParams) {
    super("rules", key, params);
    this.name = "OwnershipError";
  }
}

/** La operación es válida en forma pero viola una regla de negocio. */
export class BusinessRuleError extends DomainError {
  constructor(key: RuleKey, params?: ErrorParams) {
    super("rules", key, params);
    this.name = "BusinessRuleError";
  }
}

export function isDomainError(error: unknown): error is RecordNotFoundError | OwnershipError | BusinessRuleError {
  return error instanceof DomainError;
}

/** ¿Es `message` una clave de `errors.rules`? (los mensajes de Zod se escriben como claves). */
export function isRuleKey(message: string | undefined): message is RuleKey {
  return message !== undefined && Object.hasOwn(errors.es.rules, message);
}
