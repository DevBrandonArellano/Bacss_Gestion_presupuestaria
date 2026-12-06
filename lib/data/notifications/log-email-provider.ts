import type { NotificationProvider } from "@/lib/core/notifications/notification-provider";
import type { NotificationPayload } from "@/lib/core/notifications/types";

interface LogEmailProviderOptions {
  resolveUserEmail: (userId: string) => Promise<string | null>;
  log?: (message: string) => void;
}

/**
 * Canal EMAIL para desarrollo y tests sin `RESEND_API_KEY`: en vez de enviar,
 * escribe el correo en el log del servidor (mismo criterio que el enlace de
 * confirmación de cuenta). Nunca se usa en producción.
 */
export class LogEmailProvider implements NotificationProvider {
  readonly channel = "EMAIL" as const;
  private readonly log: (message: string) => void;

  constructor(private readonly options: LogEmailProviderOptions) {
    this.log = options.log ?? ((message) => console.info(message));
  }

  async send(payload: NotificationPayload): Promise<void> {
    const to = await this.options.resolveUserEmail(payload.userId);
    if (!to) throw new Error(`No se encontró el correo del usuario ${payload.userId}.`);
    this.log(`[notificaciones] Correo para ${to}: ${payload.title} — ${payload.body}`);
  }
}
