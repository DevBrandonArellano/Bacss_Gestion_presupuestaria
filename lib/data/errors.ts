/**
 * Errores de dominio de la capa de datos. Sus mensajes son seguros para
 * mostrarse al usuario (las Server Actions los devuelven tal cual).
 */

/** El registro no existe o pertenece a otra organización (no se distingue a propósito). */
export class RecordNotFoundError extends Error {
  constructor(entity: string) {
    super(`No se encontró ${entity}.`);
    this.name = "RecordNotFoundError";
  }
}

/** Un id referenciado (cuenta, categoría…) no pertenece a la organización o no es válido para el uso. */
export class OwnershipError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "OwnershipError";
  }
}

/** La operación es válida en forma pero viola una regla de negocio. */
export class BusinessRuleError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "BusinessRuleError";
  }
}

export function isDomainError(error: unknown): error is RecordNotFoundError | OwnershipError | BusinessRuleError {
  return error instanceof RecordNotFoundError || error instanceof OwnershipError || error instanceof BusinessRuleError;
}
