"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { authorize } from "@/lib/data/auth/authorize";
import { actionError, validationError } from "@/lib/data/action-result";
import { reallocationRepository } from "@/lib/data/repositories/reallocation-repository";
import { withOrgContext } from "@/lib/data/with-org-context";

export interface ApplyReallocationState {
  error?: string;
  success?: boolean;
}

const applyReallocationSchema = z.object({
  fromAllocationId: z.string().min(1),
  toAllocationId: z.string().min(1),
  amountCents: z.coerce.number().positive(),
});

/**
 * Ejecuta una redistribución sugerida por el motor de recomendaciones — solo
 * se invoca desde un botón que exige confirmación explícita del usuario
 * (nunca automático, sección 25-26, 110). Queda auditada en `AuditLog`.
 */
export async function applyReallocationAction(
  _prev: ApplyReallocationState,
  formData: FormData,
): Promise<ApplyReallocationState> {
  const access = await authorize("budgets:write");
  if (!access.ok) return access.state;
  const { context } = access;

  const parsed = applyReallocationSchema.safeParse({
    fromAllocationId: formData.get("fromAllocationId"),
    toAllocationId: formData.get("toAllocationId"),
    amountCents: formData.get("amountCents"),
  });

  if (!parsed.success) {
    return validationError(parsed.error.issues);
  }

  try {
    await withOrgContext(context.organizationId, (tx) =>
      reallocationRepository.apply(tx, {
        organizationId: context.organizationId,
        requestedById: context.userId,
        fromAllocationId: parsed.data.fromAllocationId,
        toAllocationId: parsed.data.toAllocationId,
        amount: parsed.data.amountCents / 100,
        reason: "Redistribución aplicada desde una recomendación del sistema.",
      }),
    );
  } catch (error) {
    // Los errores de redistribución son de dominio (se traducen); el resto se
    // registra y se reemplaza por un aviso genérico, sin filtrar detalles internos.
    return actionError(error, "No se pudo aplicar la redistribución.");
  }

  revalidatePath("/");
  return { success: true };
}
