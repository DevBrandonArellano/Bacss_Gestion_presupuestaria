"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { actionError, validationError, type ActionState } from "@/lib/data/action-result";
import { authorize } from "@/lib/data/auth/authorize";
import { budgetRepository } from "@/lib/data/repositories/budget-repository";
import { withOrgContext } from "@/lib/data/with-org-context";

export type BudgetActionState = ActionState;

const allocationSchema = z.object({
  categoryId: z.string().min(1),
  amount: z.coerce.number().nonnegative("Los montos asignados no pueden ser negativos."),
});

const budgetSchema = z
  .object({
    name: z.string().trim().min(1, "El nombre es obligatorio.").max(80),
    periodType: z.enum(["MONTHLY", "QUARTERLY", "SEMIANNUAL", "ANNUAL", "CUSTOM"]),
    startDate: z.coerce.date({ error: "La fecha inicial no es válida." }),
    endDate: z.coerce.date({ error: "La fecha final no es válida." }),
    totalAmount: z.coerce
      .number()
      .positive("El presupuesto total debe ser mayor a 0.")
      .max(1_000_000_000, "El monto es demasiado grande."),
    allowFlexible: z.boolean(),
    allocations: z.array(allocationSchema),
  })
  .refine((data) => data.endDate > data.startDate, {
    message: "La fecha final debe ser posterior a la inicial.",
    path: ["endDate"],
  });

const idSchema = z.string().min(1, "Falta el identificador del presupuesto.");

/**
 * Lee el formulario de presupuesto. Una categoría con monto 0 no se envía: al
 * crear no se asigna y al editar se quita (el repositorio la conserva en $0 si
 * ya tiene gastos o redistribuciones).
 */
function parseBudget(formData: FormData) {
  const categoryIds = formData.getAll("categoryId") as string[];
  const amounts = formData.getAll("categoryAmount") as string[];
  const allocations = categoryIds
    .map((categoryId, index) => ({ categoryId, amount: amounts[index] }))
    .filter((a) => a.categoryId && Number(a.amount) > 0);

  return budgetSchema.safeParse({
    name: formData.get("name"),
    periodType: formData.get("periodType"),
    startDate: formData.get("startDate"),
    endDate: formData.get("endDate"),
    totalAmount: formData.get("totalAmount"),
    allowFlexible: formData.get("allowFlexible") === "on",
    allocations,
  });
}

function revalidate() {
  revalidatePath("/presupuestos");
  revalidatePath("/");
}

export async function createBudgetAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const access = await authorize("budgets:write");
  if (!access.ok) return access.state;
  const { context } = access;

  const parsed = parseBudget(formData);
  if (!parsed.success) return validationError(parsed.error.issues);

  try {
    await withOrgContext(context.organizationId, (tx) =>
      budgetRepository.create(tx, {
        organizationId: context.organizationId,
        actorUserId: context.userId,
        ...parsed.data,
        allocations: parsed.data.allocations.map((a) => ({ ...a, allocationType: "FIXED" as const })),
      }),
    );
  } catch (error) {
    return actionError(error, "No se pudo crear el presupuesto.");
  }

  revalidate();
  return { success: true };
}

export async function updateBudgetAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const access = await authorize("budgets:write");
  if (!access.ok) return access.state;
  const { context } = access;

  const id = idSchema.safeParse(formData.get("id"));
  const parsed = parseBudget(formData);
  if (!id.success) return validationError(id.error.issues);
  if (!parsed.success) return validationError(parsed.error.issues);

  try {
    await withOrgContext(context.organizationId, (tx) =>
      budgetRepository.update(tx, {
        organizationId: context.organizationId,
        actorUserId: context.userId,
        id: id.data,
        ...parsed.data,
      }),
    );
  } catch (error) {
    return actionError(error, "No se pudo actualizar el presupuesto.");
  }

  revalidate();
  return { success: true };
}

export async function deleteBudgetAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const access = await authorize("budgets:write");
  if (!access.ok) return access.state;
  const { context } = access;

  const id = idSchema.safeParse(formData.get("id"));
  if (!id.success) return validationError(id.error.issues);

  try {
    await withOrgContext(context.organizationId, (tx) =>
      budgetRepository.delete(tx, { organizationId: context.organizationId, actorUserId: context.userId, id: id.data }),
    );
  } catch (error) {
    return actionError(error, "No se pudo eliminar el presupuesto.");
  }

  revalidate();
  return { success: true };
}
