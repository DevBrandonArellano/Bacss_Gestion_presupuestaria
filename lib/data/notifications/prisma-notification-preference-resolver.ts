import type { PrismaClient } from "@prisma/client";
import type { NotificationPreferenceResolver } from "@/lib/core/notifications/notification-preferences";
import { defaultEnabled } from "@/lib/core/notifications/preference-matrix";
import type { NotificationChannel } from "@/lib/core/notifications/types";

/** Solo el método que este resolver usa — `Pick<PrismaClient, ...>` exige el resto del delegate intacto. */
export interface NotificationPreferenceLookupClient {
  readonly notificationPreference: {
    readonly findUnique: PrismaClient["notificationPreference"]["findUnique"];
  };
}

/**
 * Implementación real de `NotificationPreferenceResolver` sobre
 * `NotificationPreference` (Prisma). `User` no tiene RLS (no cuelga de
 * `organizationId`, ver `prisma/rls-policies.sql`), así que no hace falta
 * `withOrgContext`/`TransactionClient` aquí — el cliente global de
 * `lib/data/prisma.ts` alcanza.
 */
export class PrismaNotificationPreferenceResolver implements NotificationPreferenceResolver {
  constructor(private readonly client: NotificationPreferenceLookupClient) {}

  async isEnabled(userId: string, channel: NotificationChannel, alertType: string): Promise<boolean> {
    const preference = await this.client.notificationPreference.findUnique({
      where: { userId_channel_alertType: { userId, channel, alertType } },
    });

    // Sin fila explícita: los canales externos quedan deshabilitados (opt-in;
    // nunca se manda un correo a quien no lo pidió) e in-app habilitado. La
    // regla vive en `defaultEnabled` y la comparte la pantalla de ajustes.
    return preference?.enabled ?? defaultEnabled(channel);
  }
}
