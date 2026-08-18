import type { NotificationProvider } from "@/lib/core/notifications/notification-provider";
import type { NotificationPreferenceResolver } from "@/lib/core/notifications/notification-preferences";
import type { NotificationPayload } from "@/lib/core/notifications/types";

export interface NotificationDispatchResult {
  channel: string;
  sent: boolean;
  error?: unknown;
}

/**
 * Punto único de envío de notificaciones. No sabe nada de Email, WhatsApp ni
 * Prisma — solo orquesta: por cada canal registrado, pregunta al resolver de
 * preferencias si el usuario lo quiere para este tipo de alerta, y si sí,
 * delega en el provider correspondiente. Agregar un canal nuevo (Push) no
 * requiere modificar esta clase (Open/Closed), solo registrar otro provider.
 */
export class NotificationService {
  constructor(
    private readonly providers: NotificationProvider[],
    private readonly preferences: NotificationPreferenceResolver,
  ) {}

  async send(payload: NotificationPayload): Promise<NotificationDispatchResult[]> {
    const results: NotificationDispatchResult[] = [];

    for (const provider of this.providers) {
      const enabled = await this.preferences.isEnabled(
        payload.userId,
        provider.channel,
        payload.alertType,
      );

      if (!enabled) {
        results.push({ channel: provider.channel, sent: false });
        continue;
      }

      try {
        await provider.send(payload);
        results.push({ channel: provider.channel, sent: true });
      } catch (error) {
        results.push({ channel: provider.channel, sent: false, error });
      }
    }

    return results;
  }
}
