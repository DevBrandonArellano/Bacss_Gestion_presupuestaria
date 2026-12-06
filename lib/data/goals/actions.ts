"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { actionError, validationError, type ActionState } from "@/lib/data/action-result";
import { authorize } from "@/lib/data/auth/authorize";
import { goalRepository } from "@/lib/data/repositories/goal-repository";
import { withOrgContext } from "@/lib/data/with-org-context";

export type { ActionState };

const MAX_AMOUNT = 1_000_000_000;

const goalFieldsSchema = z.object({
  name: z.string().trim().min(1, "El nombre es obligatorio.").max(80),
  targetAmount: z.coerce.number().positive("El monto objetivo debe ser mayor que cero.").max(MAX_AMOUNT),
  targetDate: z.coerce.date({ error: "La fecha no es válida." }).nullable(),
  priority: z.enum(["LOW", "MEDIUM", "HIGH"], { error: "Selecciona una prioridad." }),
});

const idSchema = z.string().min(1, "Falta el identificador.");

function readGoalFields(formData: FormData) {
  return goalFieldsSchema.safeParse({
    name: formData.get("name"),
    targetAmount: formData.get("targetAmount"),
    targetDate: formData.get("targetDate") || null,
    priority: formData.get("priority"),
  });
}

function revalidate() {
  revalidatePath("/metas");
  revalidatePath("/");
}

export async function createGoalAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const access = await authorize("goals:write");
  if (!access.ok) return access.state;
  const { context } = access;

  const fields = readGoalFields(formData);
  if (!fields.success) return validationError(fields.error.issues);
  const initial = z.coerce
    .number()
    .min(0, "El monto inicial no puede ser negativo.")
    .max(MAX_AMOUNT)
    .safeParse(formData.get("initialAmount") || 0);
  if (!initial.success) return validationError(initial.error.issues);

  try {
    await withOrgContext(context.organizationId, (tx) =>
      goalRepository.create(tx, {
        organizationId: context.organizationId,
        actorUserId: context.userId,
        ...fields.data,
        initialAmount: initial.data,
      }),
    );
  } catch (error) {
    return actionError(error, "No se pudo crear la meta.");
  }

  revalidate();
  return { success: true };
}

export async function updateGoalAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const access = await authorize("goals:write");
  if (!access.ok) return access.state;
  const { context } = access;

  const id = idSchema.safeParse(formData.get("id"));
  if (!id.success) return validationError(id.error.issues);
  const fields = readGoalFields(formData);
  if (!fields.success) return validationError(fields.error.issues);

  try {
    await withOrgContext(context.organizationId, (tx) =>
      goalRepository.update(tx, {
        organizationId: context.organizationId,
        actorUserId: context.userId,
        id: id.data,
        ...fields.data,
      }),
    );
  } catch (error) {
    return actionError(error, "No se pudo actualizar la meta.");
  }

  revalidate();
  return { success: true };
}

export async function deleteGoalAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const access = await authorize("goals:write");
  if (!access.ok) return access.state;
  const { context } = access;

  const id = idSchema.safeParse(formData.get("id"));
  if (!id.success) return validationError(id.error.issues);

  try {
    await withOrgContext(context.organizationId, (tx) =>
      goalRepository.delete(tx, { organizationId: context.organizationId, actorUserId: context.userId, id: id.data }),
    );
  } catch (error) {
    return actionError(error, "No se pudo eliminar la meta.");
  }

  revalidate();
  redirect("/metas");
}

const contributionSchema = z.object({
  goalId: idSchema,
  kind: z.enum(["DEPOSIT", "WITHDRAWAL"], { error: "Indica si es un aporte o un retiro." }),
  amount: z.coerce.number().positive("El monto debe ser mayor que cero.").max(MAX_AMOUNT),
  date: z.coerce.date({ error: "La fecha no es válida." }),
  note: z.string().trim().max(200).nullable(),
});

export async function addContributionAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const access = await authorize("goals:write");
  if (!access.ok) return access.state;
  const { context } = access;

  const parsed = contributionSchema.safeParse({
    goalId: formData.get("goalId"),
    kind: formData.get("kind"),
    amount: formData.get("amount"),
    date: formData.get("date"),
    note: formData.get("note") || null,
  });
  if (!parsed.success) return validationError(parsed.error.issues);
  const { kind, amount, ...rest } = parsed.data;

  try {
    await withOrgContext(context.organizationId, (tx) =>
      goalRepository.addContribution(tx, {
        organizationId: context.organizationId,
        actorUserId: context.userId,
        amount: kind === "WITHDRAWAL" ? -amount : amount,
        ...rest,
      }),
    );
  } catch (error) {
    return actionError(error, "No se pudo registrar el movimiento de la meta.");
  }

  revalidate();
  return { success: true };
}

export async function deleteContributionAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const access = await authorize("goals:write");
  if (!access.ok) return access.state;
  const { context } = access;

  const id = idSchema.safeParse(formData.get("id"));
  if (!id.success) return validationError(id.error.issues);

  try {
    await withOrgContext(context.organizationId, (tx) =>
      goalRepository.deleteContribution(tx, { organizationId: context.organizationId, actorUserId: context.userId, id: id.data }),
    );
  } catch (error) {
    return actionError(error, "No se pudo borrar el aporte.");
  }

  revalidate();
  return { success: true };
}
