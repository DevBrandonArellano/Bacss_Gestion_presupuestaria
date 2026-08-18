import type { NotificationChannel } from "@/lib/core/notifications/types";

/**
 * Resuelve si un usuario quiere recibir un tipo de alerta por un canal dado
 * (sección 45-46). La implementación real consulta NotificationPreference en
 * la base de datos; aquí solo se define el contrato para que NotificationService
 * no dependa de Prisma.
 */
export interface NotificationPreferenceResolver {
  isEnabled(userId: string, channel: NotificationChannel, alertType: string): Promise<boolean>;
}
