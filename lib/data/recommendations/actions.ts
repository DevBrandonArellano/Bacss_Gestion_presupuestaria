"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { authorize } from "@/lib/data/auth/authorize";
import {
  ReallocationCrossBudgetError,
  ReallocationExceedsAvailableError,
  ReallocationNotFoundError,
  reallocationRepository,
} from "@/lib/data/repositories/reallocation-repository";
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
    return { error: parsed.error.issues[0]?.message ?? "Datos inválidos." };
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
    if (
      error instanceof ReallocationNotFoundError ||
      error instanceof ReallocationCrossBudgetError ||
      error instanceof ReallocationExceedsAvailableError
    ) {
      return { error: error.message };
    }
    return { error: error instanceof Error ? error.message : "No se pudo aplicar la redistribución." };
  }

  revalidatePath("/");
  return { success: true };
}
