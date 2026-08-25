"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getCurrentUserContext } from "@/lib/data/auth/get-current-user-context";
import { expenseRepository } from "@/lib/data/repositories/expense-repository";
import { withOrgContext } from "@/lib/data/with-org-context";

export interface ActionState {
  error?: string;
  success?: boolean;
}

const createExpenseSchema = z.object({
  accountId: z.string().min(1, "Selecciona una cuenta."),
  categoryId: z.string().min(1, "Selecciona una categoría."),
  subcategoryId: z.string().min(1).nullable(),
  amount: z.coerce.number().positive("El monto debe ser mayor a 0."),
  date: z.coerce.date(),
  description: z.string().trim().min(1, "La descripción es obligatoria.").max(160),
  expenseType: z.enum(["FIXED", "VARIABLE", "RECURRING", "EXTRAORDINARY"]),
  notes: z.string().trim().max(500).optional().nullable(),
});

export async function createExpenseAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const context = await getCurrentUserContext();
  if (!context) return { error: "No autenticado." };

  const parsed = createExpenseSchema.safeParse({
    accountId: formData.get("accountId"),
    categoryId: formData.get("categoryId"),
    subcategoryId: formData.get("subcategoryId") || null,
    amount: formData.get("amount"),
    date: formData.get("date"),
    description: formData.get("description"),
    expenseType: formData.get("expenseType") || "VARIABLE",
    notes: formData.get("notes") || null,
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Datos inválidos." };
  }

  try {
    await withOrgContext(context.organizationId, (tx) =>
      expenseRepository.create(tx, {
        organizationId: context.organizationId,
        createdById: context.userId,
        ...parsed.data,
      }),
    );
  } catch (error) {
    return { error: error instanceof Error ? error.message : "No se pudo registrar el gasto." };
  }

  revalidatePath("/gastos");
  return { success: true };
}
