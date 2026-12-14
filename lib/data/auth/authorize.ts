import { can, type Permission } from "@/lib/core/permissions";
import type { ActionState } from "@/lib/data/action-result";
import { getCurrentUserContext, type UserContext } from "@/lib/data/auth/get-current-user-context";
import { getI18n } from "@/lib/i18n/server";
import { interpolate } from "@/lib/i18n/translate";

export type Authorization = { ok: true; context: UserContext } | { ok: false; state: ActionState };

/** Mensaje de rechazo, en lenguaje del usuario. */
export async function deniedMessage(context: UserContext, permission: Permission): Promise<string> {
  const { d } = await getI18n();
  return interpolate(d.common.denied, { role: d.common.roles[context.role], permission: d.common.permissions[permission] });
}

/**
 * Primera línea de toda Server Action: exige sesión y, si se indica, un permiso
 * del rol en la organización activa. `null` = basta con la sesión (acciones
 * sobre datos propios del usuario, como sus notificaciones). La UI esconde los
 * controles, pero la autorización real es esta.
 */
export async function authorize(permission: Permission | null): Promise<Authorization> {
  const context = await getCurrentUserContext();
  if (!context) return { ok: false, state: { error: (await getI18n()).d.common.notAuthenticated } };
  if (permission && !can(context.role, permission)) return { ok: false, state: { error: await deniedMessage(context, permission) } };
  return { ok: true, context };
}
