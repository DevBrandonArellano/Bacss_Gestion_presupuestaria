"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getCurrentUserContext } from "@/lib/data/auth/get-current-user-context";
import { transferRepository } from "@/lib/data/repositories/transfer-repository";
import { withOrgContext } from "@/lib/data/with-org-context";

export interface ActionState {
  error?: string;
  success?: boolean;
}

const createTransferSchema = z.object({
  fromAccountId: z.string().min(1, "Selecciona la cuenta de origen."),
  toAccountId: z.string().min(1, "Selecciona la cuenta de destino."),
  amount: z.coerce.number().positive("El monto debe ser mayor a 0."),
  date: z.coerce.date(),
  notes: z.string().trim().max(500).optional().nullable(),
});

export async function createTransferAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const context = await getCurrentUserContext();
  if (!context) return { error: "No autenticado." };

  const parsed = createTransferSchema.safeParse({
    fromAccountId: formData.get("fromAccountId"),
    toAccountId: formData.get("toAccountId"),
    amount: formData.get("amount"),
    date: formData.get("date"),
    notes: formData.get("notes") || null,
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Datos inválidos." };
  }

  try {
    await withOrgContext(context.organizationId, (tx) =>
      transferRepository.create(tx, { organizationId: context.organizationId, ...parsed.data }),
    );
  } catch (error) {
    return { error: error instanceof Error ? error.message : "No se pudo registrar la transferencia." };
  }

  revalidatePath("/cuentas");
  return { success: true };
}
