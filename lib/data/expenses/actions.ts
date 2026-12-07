"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { actionError, validationError, type ActionState } from "@/lib/data/action-result";
import { authorize } from "@/lib/data/auth/authorize";
import { expenseRepository } from "@/lib/data/repositories/expense-repository";
import { withOrgContext } from "@/lib/data/with-org-context";

export type { ActionState };

const expenseSchema = z.object({
  accountId: z.string().min(1, "selectAccount"),
  categoryId: z.string().min(1, "selectCategory"),
  subcategoryId: z.string().min(1).nullable(),
  amount: z.coerce.number().positive("amountPositive").max(1_000_000_000, "amountTooLarge"),
  date: z.coerce.date({ error: "dateInvalid" }),
  description: z.string().trim().min(1, "descriptionRequired").max(160),
  expenseType: z.enum(["FIXED", "VARIABLE", "RECURRING", "EXTRAORDINARY"]),
  notes: z.string().trim().max(500).optional().nullable(),
});

const idSchema = z.string().min(1, "missingId");

function parseExpense(formData: FormData) {
  return expenseSchema.safeParse({
    accountId: formData.get("accountId"),
    categoryId: formData.get("categoryId"),
    subcategoryId: formData.get("subcategoryId") || null,
    amount: formData.get("amount"),
    date: formData.get("date"),
    description: formData.get("description"),
    expenseType: formData.get("expenseType") || "VARIABLE",
    notes: formData.get("notes") || null,
  });
}

function revalidate() {
  revalidatePath("/gastos");
  revalidatePath("/");
}

export async function createExpenseAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const access = await authorize("movements:write");
  if (!access.ok) return access.state;
  const { context } = access;

  const parsed = parseExpense(formData);
  if (!parsed.success) return validationError(parsed.error.issues);

  try {
    await withOrgContext(context.organizationId, (tx) =>
      expenseRepository.create(tx, { organizationId: context.organizationId, createdById: context.userId, ...parsed.data }),
    );
  } catch (error) {
    return actionError(error, "No se pudo registrar el gasto.");
  }

  revalidate();
  return { success: true };
}

export async function updateExpenseAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const access = await authorize("movements:write");
  if (!access.ok) return access.state;
  const { context } = access;

  const id = idSchema.safeParse(formData.get("id"));
  const parsed = parseExpense(formData);
  if (!id.success) return validationError(id.error.issues);
  if (!parsed.success) return validationError(parsed.error.issues);

  try {
    await withOrgContext(context.organizationId, (tx) =>
      expenseRepository.update(tx, {
        organizationId: context.organizationId,
        actorUserId: context.userId,
        id: id.data,
        ...parsed.data,
      }),
    );
  } catch (error) {
    return actionError(error, "No se pudo actualizar el gasto.");
  }

  revalidate();
  return { success: true };
}

export async function deleteExpenseAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const access = await authorize("movements:write");
  if (!access.ok) return access.state;
  const { context } = access;

  const id = idSchema.safeParse(formData.get("id"));
  if (!id.success) return validationError(id.error.issues);

  try {
    await withOrgContext(context.organizationId, (tx) =>
      expenseRepository.delete(tx, { organizationId: context.organizationId, actorUserId: context.userId, id: id.data }),
    );
  } catch (error) {
    return actionError(error, "No se pudo eliminar el gasto.");
  }

  revalidate();
  return { success: true };
}
