"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { actionError, validationError, type ActionState } from "@/lib/data/action-result";
import { authorize } from "@/lib/data/auth/authorize";
import { incomeRepository } from "@/lib/data/repositories/income-repository";
import { withOrgContext } from "@/lib/data/with-org-context";

export type { ActionState };

const incomeSchema = z.object({
  accountId: z.string().min(1, "Selecciona una cuenta."),
  categoryId: z.string().min(1, "Selecciona una categoría."),
  amount: z.coerce.number().positive("El monto debe ser mayor a 0.").max(1_000_000_000, "El monto es demasiado grande."),
  date: z.coerce.date({ error: "La fecha no es válida." }),
  description: z.string().trim().min(1, "La descripción es obligatoria.").max(160),
  notes: z.string().trim().max(500).optional().nullable(),
});

const idSchema = z.string().min(1, "Falta el identificador del ingreso.");

function parseIncome(formData: FormData) {
  return incomeSchema.safeParse({
    accountId: formData.get("accountId"),
    categoryId: formData.get("categoryId"),
    amount: formData.get("amount"),
    date: formData.get("date"),
    description: formData.get("description"),
    notes: formData.get("notes") || null,
  });
}

function revalidate() {
  revalidatePath("/ingresos");
  revalidatePath("/");
}

export async function createIncomeAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const access = await authorize("movements:write");
  if (!access.ok) return access.state;
  const { context } = access;

  const parsed = parseIncome(formData);
  if (!parsed.success) return validationError(parsed.error.issues);

  try {
    await withOrgContext(context.organizationId, (tx) =>
      incomeRepository.create(tx, { organizationId: context.organizationId, createdById: context.userId, ...parsed.data }),
    );
  } catch (error) {
    return actionError(error, "No se pudo registrar el ingreso.");
  }

  revalidate();
  return { success: true };
}

export async function updateIncomeAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const access = await authorize("movements:write");
  if (!access.ok) return access.state;
  const { context } = access;

  const id = idSchema.safeParse(formData.get("id"));
  const parsed = parseIncome(formData);
  if (!id.success) return validationError(id.error.issues);
  if (!parsed.success) return validationError(parsed.error.issues);

  try {
    await withOrgContext(context.organizationId, (tx) =>
      incomeRepository.update(tx, {
        organizationId: context.organizationId,
        actorUserId: context.userId,
        id: id.data,
        ...parsed.data,
      }),
    );
  } catch (error) {
    return actionError(error, "No se pudo actualizar el ingreso.");
  }

  revalidate();
  return { success: true };
}

export async function deleteIncomeAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const access = await authorize("movements:write");
  if (!access.ok) return access.state;
  const { context } = access;

  const id = idSchema.safeParse(formData.get("id"));
  if (!id.success) return validationError(id.error.issues);

  try {
    await withOrgContext(context.organizationId, (tx) =>
      incomeRepository.delete(tx, { organizationId: context.organizationId, actorUserId: context.userId, id: id.data }),
    );
  } catch (error) {
    return actionError(error, "No se pudo eliminar el ingreso.");
  }

  revalidate();
  return { success: true };
}
