"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { actionError, validationError, type ActionState } from "@/lib/data/action-result";
import { BusinessRuleError } from "@/lib/data/errors";
import { authorize } from "@/lib/data/auth/authorize";
import { accountRepository } from "@/lib/data/repositories/account-repository";
import { withOrgContext } from "@/lib/data/with-org-context";

export type { ActionState };

const ACCOUNT_TYPES = ["BANK", "CASH", "CREDIT_CARD", "DEBIT_CARD", "SAVINGS", "INVESTMENT", "OTHER"] as const;

const optionalDay = z.coerce.number().int().min(1, "El día debe estar entre 1 y 31.").max(31, "El día debe estar entre 1 y 31.").nullable();

const accountFieldsSchema = z.object({
  name: z.string().trim().min(1, "El nombre es obligatorio.").max(80),
  creditLimit: z.coerce.number().nonnegative("El cupo no puede ser negativo.").max(1_000_000_000).nullable(),
  statementDay: optionalDay,
  dueDay: optionalDay,
  /**
   * Monto tal como lo escribe la persona: en cuentas normales es el saldo
   * inicial (puede ser negativo si está sobregirada); en tarjetas es la deuda
   * inicial (positiva), que se guarda como saldo negativo.
   */
  openingAmount: z.coerce.number().min(-1_000_000_000).max(1_000_000_000),
});

const idSchema = z.string().min(1, "Falta el identificador de la cuenta.");

function readFields(formData: FormData) {
  return accountFieldsSchema.safeParse({
    name: formData.get("name"),
    creditLimit: formData.get("creditLimit") || null,
    statementDay: formData.get("statementDay") || null,
    dueDay: formData.get("dueDay") || null,
    openingAmount: formData.get("openingAmount") || 0,
  });
}

function toRepositoryFields(data: z.infer<typeof accountFieldsSchema>, isCreditCard: boolean) {
  const { openingAmount, ...rest } = data;
  if (isCreditCard && openingAmount < 0) {
    throw new BusinessRuleError("La deuda inicial de una tarjeta no puede ser negativa.");
  }
  return {
    ...rest,
    creditLimit: isCreditCard ? rest.creditLimit : null,
    statementDay: isCreditCard ? rest.statementDay : null,
    dueDay: isCreditCard ? rest.dueDay : null,
    openingBalance: isCreditCard ? -openingAmount : openingAmount,
  };
}

function revalidate() {
  revalidatePath("/cuentas", "layout");
  revalidatePath("/");
}

export async function createAccountAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const access = await authorize("catalog:write");
  if (!access.ok) return access.state;
  const { context } = access;

  const type = z.enum(ACCOUNT_TYPES).safeParse(formData.get("type"));
  if (!type.success) return { error: "Selecciona un tipo de cuenta." };
  const parsed = readFields(formData);
  if (!parsed.success) return validationError(parsed.error.issues);

  try {
    const fields = toRepositoryFields(parsed.data, type.data === "CREDIT_CARD");
    await withOrgContext(context.organizationId, (tx) =>
      accountRepository.create(tx, {
        organizationId: context.organizationId,
        actorUserId: context.userId,
        type: type.data,
        ...fields,
      }),
    );
  } catch (error) {
    return actionError(error, "No se pudo crear la cuenta.");
  }

  revalidate();
  return { success: true };
}

export async function updateAccountAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const access = await authorize("catalog:write");
  if (!access.ok) return access.state;
  const { context } = access;

  const id = idSchema.safeParse(formData.get("id"));
  const parsed = readFields(formData);
  if (!id.success) return validationError(id.error.issues);
  if (!parsed.success) return validationError(parsed.error.issues);

  try {
    await withOrgContext(context.organizationId, async (tx) => {
      // El tipo no se edita (cambiaría el significado del saldo): se lee de la BD.
      const account = await accountRepository.get(tx, context.organizationId, id.data);
      const fields = toRepositoryFields(parsed.data, account.type === "CREDIT_CARD");
      return accountRepository.update(tx, {
        organizationId: context.organizationId,
        actorUserId: context.userId,
        id: id.data,
        ...fields,
      });
    });
  } catch (error) {
    return actionError(error, "No se pudo actualizar la cuenta.");
  }

  revalidate();
  return { success: true };
}

async function runAccountCommand(
  formData: FormData,
  command: "archive" | "restore",
  fallback: string,
): Promise<ActionState> {
  const access = await authorize("catalog:write");
  if (!access.ok) return access.state;
  const { context } = access;

  const id = idSchema.safeParse(formData.get("id"));
  if (!id.success) return validationError(id.error.issues);

  try {
    await withOrgContext(context.organizationId, (tx) =>
      accountRepository[command](tx, { organizationId: context.organizationId, actorUserId: context.userId, id: id.data }),
    );
  } catch (error) {
    return actionError(error, fallback);
  }

  revalidate();
  return { success: true };
}

export async function archiveAccountAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  return runAccountCommand(formData, "archive", "No se pudo archivar la cuenta.");
}

export async function restoreAccountAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  return runAccountCommand(formData, "restore", "No se pudo restaurar la cuenta.");
}
