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
  amount: z.coerce.number().nonnegative("allocationNegative"),
});

const budgetSchema = z
  .object({
    name: z.string().trim().min(1, "nameRequired").max(80),
    periodType: z.enum(["MONTHLY", "QUARTERLY", "SEMIANNUAL", "ANNUAL", "CUSTOM"]),
    startDate: z.coerce.date({ error: "startDateInvalid" }),
    endDate: z.coerce.date({ error: "endDateInvalid" }),
    totalAmount: z.coerce
      .number()
      .positive("budgetTotalPositive")
      .max(1_000_000_000, "amountTooLarge"),
    allowFlexible: z.boolean(),
    allocations: z.array(allocationSchema),
  })
  .refine((data) => data.endDate > data.startDate, {
    message: "endAfterStart",
    path: ["endDate"],
  });

const idSchema = z.string().min(1, "missingId");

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
