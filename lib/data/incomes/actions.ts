"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getCurrentUserContext } from "@/lib/data/auth/get-current-user-context";
import { incomeRepository } from "@/lib/data/repositories/income-repository";
import { withOrgContext } from "@/lib/data/with-org-context";

export interface ActionState {
  error?: string;
  success?: boolean;
}

const createIncomeSchema = z.object({
  accountId: z.string().min(1, "Selecciona una cuenta."),
  categoryId: z.string().min(1, "Selecciona una categoría."),
  amount: z.coerce.number().positive("El monto debe ser mayor a 0."),
  date: z.coerce.date(),
  description: z.string().trim().min(1, "La descripción es obligatoria.").max(160),
  notes: z.string().trim().max(500).optional().nullable(),
});

export async function createIncomeAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const context = await getCurrentUserContext();
  if (!context) return { error: "No autenticado." };

  const parsed = createIncomeSchema.safeParse({
    accountId: formData.get("accountId"),
    categoryId: formData.get("categoryId"),
    amount: formData.get("amount"),
    date: formData.get("date"),
    description: formData.get("description"),
    notes: formData.get("notes") || null,
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Datos inválidos." };
  }

  await withOrgContext(context.organizationId, (tx) =>
    incomeRepository.create(tx, {
      organizationId: context.organizationId,
      createdById: context.userId,
      ...parsed.data,
    }),
  );

  revalidatePath("/ingresos");
  return { success: true };
}
