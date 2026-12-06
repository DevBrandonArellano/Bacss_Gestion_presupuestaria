"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { adjustmentsSchema } from "@/lib/core/scenarios/adjustments-schema";
import { actionError, validationError, type ActionState } from "@/lib/data/action-result";
import { getCurrentUserContext } from "@/lib/data/auth/get-current-user-context";
import { scenarioRepository } from "@/lib/data/repositories/scenario-repository";
import { withOrgContext } from "@/lib/data/with-org-context";

export type { ActionState };

function parseJson(value: FormDataEntryValue | null): unknown {
  if (typeof value !== "string") return null;
  try {
    return JSON.parse(value);
  } catch {
    return null;
  }
}

export async function createScenarioAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const context = await getCurrentUserContext();
  if (!context) return { error: "No autenticado." };
  const name = z.string().trim().min(1, "Ponle un nombre al escenario.").max(80).safeParse(formData.get("name"));
  if (!name.success) return validationError(name.error.issues);
  const adjustments = adjustmentsSchema.safeParse(parseJson(formData.get("adjustments")));
  if (!adjustments.success) return validationError(adjustments.error.issues);

  let id: string;
  try {
    const scenario = await withOrgContext(context.organizationId, (tx) =>
      scenarioRepository.create(tx, {
        organizationId: context.organizationId,
        actorUserId: context.userId,
        name: name.data,
        adjustments: adjustments.data,
      }),
    );
    id = scenario.id;
  } catch (error) {
    return actionError(error, "No se pudo guardar el escenario.");
  }
  revalidatePath("/escenarios");
  redirect(`/escenarios/${id}`);
}

export async function deleteScenarioAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const context = await getCurrentUserContext();
  if (!context) return { error: "No autenticado." };
  const id = z.string().min(1).safeParse(formData.get("id"));
  if (!id.success) return { error: "Falta el identificador del escenario." };

  try {
    await withOrgContext(context.organizationId, (tx) =>
      scenarioRepository.delete(tx, { organizationId: context.organizationId, actorUserId: context.userId, id: id.data }),
    );
  } catch (error) {
    return actionError(error, "No se pudo borrar el escenario.");
  }
  revalidatePath("/escenarios");
  redirect("/escenarios");
}
