import { can, PERMISSION_LABELS, ROLE_LABELS, type Permission } from "@/lib/core/permissions";
import type { ActionState } from "@/lib/data/action-result";
import { getCurrentUserContext, type UserContext } from "@/lib/data/auth/get-current-user-context";

export type Authorization = { ok: true; context: UserContext } | { ok: false; state: ActionState };

/** Mensaje de rechazo, en lenguaje del usuario. */
export function deniedMessage(context: UserContext, permission: Permission): string {
  return `Tu rol en esta organización (${ROLE_LABELS[context.role]}) no permite ${PERMISSION_LABELS[permission]}.`;
}

/**
 * Primera línea de toda Server Action: exige sesión y, si se indica, un permiso
 * del rol en la organización activa. `null` = basta con la sesión (acciones
 * sobre datos propios del usuario, como sus notificaciones). La UI esconde los
 * controles, pero la autorización real es esta.
 */
export async function authorize(permission: Permission | null): Promise<Authorization> {
  const context = await getCurrentUserContext();
  if (!context) return { ok: false, state: { error: "No autenticado." } };
  if (permission && !can(context.role, permission)) return { ok: false, state: { error: deniedMessage(context, permission) } };
  return { ok: true, context };
}
