"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { actionError, validationError, type ActionState } from "@/lib/data/action-result";
import { authorize } from "@/lib/data/auth/authorize";
import { transferRepository } from "@/lib/data/repositories/transfer-repository";
import { withOrgContext } from "@/lib/data/with-org-context";

export type { ActionState };

const transferSchema = z.object({
  fromAccountId: z.string().min(1, "selectFromAccount"),
  toAccountId: z.string().min(1, "selectToAccount"),
  amount: z.coerce.number().positive("amountPositive").max(1_000_000_000, "amountTooLarge"),
  date: z.coerce.date({ error: "dateInvalid" }),
  notes: z.string().trim().max(500).optional().nullable(),
});

const idSchema = z.string().min(1, "missingId");

function parseTransfer(formData: FormData) {
  return transferSchema.safeParse({
    fromAccountId: formData.get("fromAccountId"),
    toAccountId: formData.get("toAccountId"),
    amount: formData.get("amount"),
    date: formData.get("date"),
    notes: formData.get("notes") || null,
  });
}

function revalidate() {
  revalidatePath("/cuentas");
  revalidatePath("/");
}

export async function createTransferAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const access = await authorize("movements:write");
  if (!access.ok) return access.state;
  const { context } = access;

  const parsed = parseTransfer(formData);
  if (!parsed.success) return validationError(parsed.error.issues);

  try {
    await withOrgContext(context.organizationId, (tx) =>
      transferRepository.create(tx, { organizationId: context.organizationId, actorUserId: context.userId, ...parsed.data }),
    );
  } catch (error) {
    return actionError(error, "No se pudo registrar la transferencia.");
  }

  revalidate();
  return { success: true };
}

export async function updateTransferAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const access = await authorize("movements:write");
  if (!access.ok) return access.state;
  const { context } = access;

  const id = idSchema.safeParse(formData.get("id"));
  const parsed = parseTransfer(formData);
  if (!id.success) return validationError(id.error.issues);
  if (!parsed.success) return validationError(parsed.error.issues);

  try {
    await withOrgContext(context.organizationId, (tx) =>
      transferRepository.update(tx, {
        organizationId: context.organizationId,
        actorUserId: context.userId,
        id: id.data,
        ...parsed.data,
      }),
    );
  } catch (error) {
    return actionError(error, "No se pudo actualizar la transferencia.");
  }

  revalidate();
  return { success: true };
}

export async function deleteTransferAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const access = await authorize("movements:write");
  if (!access.ok) return access.state;
  const { context } = access;

  const id = idSchema.safeParse(formData.get("id"));
  if (!id.success) return validationError(id.error.issues);

  try {
    await withOrgContext(context.organizationId, (tx) =>
      transferRepository.delete(tx, { organizationId: context.organizationId, actorUserId: context.userId, id: id.data }),
    );
  } catch (error) {
    return actionError(error, "No se pudo eliminar la transferencia.");
  }

  revalidate();
  return { success: true };
}
