"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getCurrentUserContext } from "@/lib/data/auth/get-current-user-context";
import { accountRepository } from "@/lib/data/repositories/account-repository";
import { withOrgContext } from "@/lib/data/with-org-context";

export interface ActionState {
  error?: string;
  success?: boolean;
}

const createAccountSchema = z.object({
  name: z.string().trim().min(1, "El nombre es obligatorio.").max(80),
  type: z.enum(["BANK", "CASH", "CREDIT_CARD", "DEBIT_CARD", "SAVINGS", "INVESTMENT", "OTHER"]),
  creditLimit: z.coerce.number().nonnegative().optional().nullable(),
});

export async function createAccountAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const context = await getCurrentUserContext();
  if (!context) return { error: "No autenticado." };

  const parsed = createAccountSchema.safeParse({
    name: formData.get("name"),
    type: formData.get("type"),
    creditLimit: formData.get("creditLimit") || null,
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Datos inválidos." };
  }

  await withOrgContext(context.organizationId, (tx) =>
    accountRepository.create(tx, { organizationId: context.organizationId, ...parsed.data }),
  );

  revalidatePath("/cuentas");
  return { success: true };
}
