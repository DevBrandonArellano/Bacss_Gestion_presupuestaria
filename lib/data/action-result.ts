import { isDomainError } from "@/lib/data/errors";

export interface ActionState {
  error?: string;
  success?: boolean;
}

/**
 * Mensaje de error para devolver desde una Server Action: los errores de
 * dominio (mensajes pensados para el usuario) se muestran tal cual; cualquier
 * otro (Prisma, red, bugs) se registra en el servidor y se reemplaza por un
 * mensaje genérico, para no filtrar detalles internos.
 */
export function actionError(error: unknown, fallback: string): ActionState {
  if (isDomainError(error)) return { error: error.message };
  console.error(error);
  return { error: fallback };
}

/** Primer mensaje de validación de Zod. */
export function validationError(issues: { message: string }[]): ActionState {
  return { error: issues[0]?.message ?? "Datos inválidos." };
}
