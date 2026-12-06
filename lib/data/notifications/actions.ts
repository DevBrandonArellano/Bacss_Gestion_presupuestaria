"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { ALERT_TYPES, CONFIGURABLE_CHANNELS, preferenceFieldName } from "@/lib/core/notifications/preference-matrix";
import { actionError, validationError, type ActionState } from "@/lib/data/action-result";
import { authorize } from "@/lib/data/auth/authorize";
import { notificationRepository } from "@/lib/data/repositories/notification-repository";
import { withOrgContext } from "@/lib/data/with-org-context";

export type { ActionState };

const idSchema = z.string().min(1, "Falta el identificador de la notificación.");

/** El contador de la campana vive en el layout raíz: hay que revalidarlo entero. */
function revalidate() {
  revalidatePath("/", "layout");
}

async function runOnNotification(
  formData: FormData,
  command: "markRead" | "archive",
  fallback: string,
): Promise<ActionState> {
  // Sin permiso de rol: cada usuario gestiona solo sus propias notificaciones.
  const access = await authorize(null);
  if (!access.ok) return access.state;
  const { context } = access;

  const id = idSchema.safeParse(formData.get("id"));
  if (!id.success) return validationError(id.error.issues);

  try {
    await withOrgContext(context.organizationId, (tx) =>
      notificationRepository[command](tx, { userId: context.userId, id: id.data }),
    );
  } catch (error) {
    return actionError(error, fallback);
  }

  revalidate();
  return { success: true };
}

export async function markNotificationReadAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  return runOnNotification(formData, "markRead", "No se pudo marcar la notificación como leída.");
}

export async function archiveNotificationAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  return runOnNotification(formData, "archive", "No se pudo archivar la notificación.");
}

export async function markAllNotificationsReadAction(): Promise<ActionState> {
  // Sin permiso de rol: cada usuario gestiona solo sus propias notificaciones.
  const access = await authorize(null);
  if (!access.ok) return access.state;
  const { context } = access;

  try {
    await withOrgContext(context.organizationId, (tx) => notificationRepository.markAllRead(tx, context.userId));
  } catch (error) {
    return actionError(error, "No se pudieron marcar las notificaciones.");
  }

  revalidate();
  return { success: true };
}

export async function saveNotificationPreferencesAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  // Sin permiso de rol: cada usuario gestiona solo sus propias notificaciones.
  const access = await authorize(null);
  if (!access.ok) return access.state;
  const { context } = access;

  // Un checkbox sin marcar no viaja en el formulario: cada celda se guarda explícitamente.
  const entries = ALERT_TYPES.flatMap((type) =>
    CONFIGURABLE_CHANNELS.map((channel) => ({
      channel,
      alertType: type.value,
      enabled: formData.get(preferenceFieldName(channel, type.value)) === "on",
    })),
  );

  try {
    await withOrgContext(context.organizationId, (tx) =>
      notificationRepository.savePreferences(tx, context.userId, entries),
    );
  } catch (error) {
    return actionError(error, "No se pudieron guardar las preferencias.");
  }

  revalidatePath("/ajustes/notificaciones");
  return { success: true };
}
