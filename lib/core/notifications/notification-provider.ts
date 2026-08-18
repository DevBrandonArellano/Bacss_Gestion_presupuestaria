import type { NotificationChannel, NotificationPayload } from "@/lib/core/notifications/types";

/**
 * Un canal de envío (Email, WhatsApp, In-App, Push...). Cada implementación
 * concreta vive fuera de lib/core (p.ej. lib/data/notifications/resend-provider.ts)
 * para que el dominio nunca dependa de un SDK externo (sección 43 del brief).
 */
export interface NotificationProvider {
  readonly channel: NotificationChannel;
  send(payload: NotificationPayload): Promise<void>;
}
