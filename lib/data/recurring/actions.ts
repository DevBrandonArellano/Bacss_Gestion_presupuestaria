"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { actionError, validationError, type ActionState } from "@/lib/data/action-result";
import type { Permission } from "@/lib/core/permissions";
import { authorize } from "@/lib/data/auth/authorize";
import { safeParseTemplate } from "@/lib/data/recurring/template";
import { recurringRepository } from "@/lib/data/repositories/recurring-repository";
import { withOrgContext } from "@/lib/data/with-org-context";
import { todayDateOnly } from "@/lib/format";

export type { ActionState };

const idSchema = z.string().min(1, "Falta el identificador.");

const ruleSchema = z.object({
  frequency: z.enum(["WEEKLY", "MONTHLY", "QUARTERLY", "ANNUAL"], { error: "Selecciona una frecuencia." }),
  startDate: z.coerce.date({ error: "La fecha de inicio no es válida." }),
  autoConfirm: z.boolean(),
});

/** Las páginas que muestran movimientos generados (o pendientes) por una regla. */
function revalidate() {
  revalidatePath("/recurrentes");
  revalidatePath("/gastos");
  revalidatePath("/ingresos");
  revalidatePath("/cuentas", "layout");
  revalidatePath("/");
}

export async function createRecurringRuleAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const access = await authorize("catalog:write");
  if (!access.ok) return access.state;
  const { context } = access;

  const type = z.enum(["EXPENSE", "INCOME"]).safeParse(formData.get("type"));
  if (!type.success) return { error: "Indica si es un gasto o un ingreso." };

  const rawTemplate = {
    amount: Number(formData.get("amount")),
    description: formData.get("description"),
    accountId: formData.get("accountId"),
    categoryId: formData.get("categoryId"),
    ...(type.data === "EXPENSE" ? { subcategoryId: formData.get("subcategoryId") || null } : {}),
  };
  const template = safeParseTemplate(type.data, rawTemplate);
  if (!template.success) return validationError(template.issues);
  const rule = ruleSchema.safeParse({
    frequency: formData.get("frequency"),
    startDate: formData.get("startDate"),
    autoConfirm: formData.get("autoConfirm") === "on",
  });
  if (!rule.success) return validationError(rule.error.issues);

  try {
    await withOrgContext(context.organizationId, async (tx) => {
      await recurringRepository.create(tx, {
        organizationId: context.organizationId,
        actorUserId: context.userId,
        ...template.data,
        ...rule.data,
      });
      // Si la regla empieza hoy (o antes), su primera ocurrencia aparece ya,
      // sin esperar a la corrida diaria del cron (que es idempotente).
      await recurringRepository.runDue(tx, context.organizationId, todayDateOnly());
    });
  } catch (error) {
    return actionError(error, "No se pudo crear la regla recurrente.");
  }

  revalidate();
  return { success: true };
}

async function withRule(
  permission: Permission,
  formData: FormData,
  fallback: string,
  run: (organizationId: string, actorUserId: string, id: string) => Promise<unknown>,
): Promise<ActionState> {
  const access = await authorize(permission);
  if (!access.ok) return access.state;
  const { context } = access;
  const id = idSchema.safeParse(formData.get("id"));
  if (!id.success) return validationError(id.error.issues);
  try {
    await run(context.organizationId, context.userId, id.data);
  } catch (error) {
    return actionError(error, fallback);
  }
  revalidate();
  return { success: true };
}

export async function pauseRecurringRuleAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  return withRule("catalog:write", formData, "No se pudo pausar la regla.", (organizationId, actorUserId, id) =>
    withOrgContext(organizationId, (tx) => recurringRepository.setActive(tx, { organizationId, actorUserId, id }, false)),
  );
}

export async function resumeRecurringRuleAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  return withRule("catalog:write", formData, "No se pudo reanudar la regla.", (organizationId, actorUserId, id) =>
    withOrgContext(organizationId, async (tx) => {
      await recurringRepository.setActive(tx, { organizationId, actorUserId, id }, true);
      await recurringRepository.runDue(tx, organizationId, todayDateOnly());
    }),
  );
}

export async function deleteRecurringRuleAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  return withRule("catalog:write", formData, "No se pudo eliminar la regla.", (organizationId, actorUserId, id) =>
    withOrgContext(organizationId, (tx) => recurringRepository.delete(tx, { organizationId, actorUserId, id })),
  );
}

export async function skipOccurrenceAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  return withRule("movements:write", formData, "No se pudo omitir el movimiento.", (organizationId, actorUserId, id) =>
    withOrgContext(organizationId, (tx) => recurringRepository.skip(tx, { organizationId, actorUserId, id })),
  );
}

export async function confirmOccurrenceAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const amount = z.coerce
    .number()
    .positive("El monto debe ser mayor que cero.")
    .max(1_000_000_000)
    .nullable()
    .safeParse(formData.get("amount") || null);
  if (!amount.success) return validationError(amount.error.issues);
  return withRule("movements:write", formData, "No se pudo confirmar el movimiento.", (organizationId, actorUserId, id) =>
    withOrgContext(organizationId, (tx) => recurringRepository.confirm(tx, { organizationId, actorUserId, id, amount: amount.data })),
  );
}
