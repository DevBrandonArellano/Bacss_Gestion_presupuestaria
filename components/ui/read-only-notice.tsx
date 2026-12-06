import { Lock } from "lucide-react";
import { PERMISSION_LABELS, ROLE_LABELS, type Permission, type Role } from "@/lib/core/permissions";

/** Reemplaza un formulario cuando el rol no tiene el permiso (la acción del servidor lo rechazaría igual). */
export function ReadOnlyNotice({ role, permission }: { role: Role; permission: Permission }) {
  return (
    <p className="flex items-center gap-2 rounded-2xl p-4 text-sm text-muted-foreground neu-inset-sm" data-testid="read-only-notice">
      <Lock aria-hidden className="size-4 shrink-0" />
      Tu rol ({ROLE_LABELS[role]}) no permite {PERMISSION_LABELS[permission]} en esta organización: solo puedes consultar.
    </p>
  );
}
