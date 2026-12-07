import { Lock } from "lucide-react";
import type { Permission, Role } from "@/lib/core/permissions";
import { getI18n } from "@/lib/i18n/server";
import { interpolate } from "@/lib/i18n/translate";

/** Reemplaza un formulario cuando el rol no tiene el permiso (la acción del servidor lo rechazaría igual). */
export async function ReadOnlyNotice({ role, permission }: { role: Role; permission: Permission }) {
  const { d } = await getI18n();
  return (
    <p className="flex items-center gap-2 rounded-2xl p-4 text-sm text-muted-foreground neu-inset-sm" data-testid="read-only-notice">
      <Lock aria-hidden className="size-4 shrink-0" />
      {interpolate(d.common.readOnly, { role: d.common.roles[role], permission: d.common.permissions[permission] })}
    </p>
  );
}
