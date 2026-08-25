import type { Resend } from "resend";
import type { NotificationProvider } from "@/lib/core/notifications/notification-provider";
import type { NotificationPayload } from "@/lib/core/notifications/types";

/** Solo el método que este provider usa — `Pick<Resend, "emails">` exige el resto de `Emails` intacto. */
export interface ResendEmailsClient {
  readonly emails: { readonly send: Resend["emails"]["send"] };
}

export interface ResendEmailProviderOptions {
  readonly client: ResendEmailsClient;
  readonly fromEmail: string;
  /** Inyectado (no importa Prisma directo) para que el provider sea testeable sin DB real. */
  readonly resolveUserEmail: (userId: string) => Promise<string | null>;
}

/**
 * Implementación real del canal EMAIL sobre Resend (docs/ARCHITECTURE.md §I/§M).
 * `NotificationPayload` solo trae `userId` (no email) para no acoplar el
 * contrato del dominio a un canal concreto — este provider resuelve el
 * email en el borde, vía `resolveUserEmail`.
 */
export class ResendEmailProvider implements NotificationProvider {
  readonly channel = "EMAIL" as const;

  private readonly client: ResendEmailsClient;
  private readonly fromEmail: string;
  private readonly resolveUserEmail: (userId: string) => Promise<string | null>;

  constructor(options: ResendEmailProviderOptions) {
    this.client = options.client;
    this.fromEmail = options.fromEmail;
    this.resolveUserEmail = options.resolveUserEmail;
  }

  async send(payload: NotificationPayload): Promise<void> {
    const email = await this.resolveUserEmail(payload.userId);
    if (!email) {
      throw new Error(`No se encontró un email para el usuario ${payload.userId}; no se envió la notificación.`);
    }

    // El SDK de Resend puede resolver la promesa con éxito HTTP y aun así
    // traer el fallo real en `error` (p.ej. dominio remitente no verificado,
    // destinatario inválido) — hay que revisarlo explícitamente, no basta
    // con el try/catch de `NotificationService` alrededor de esta llamada.
    const { error } = await this.client.emails.send({
      from: this.fromEmail,
      to: email,
      subject: payload.title,
      text: payload.body,
    });

    if (error) {
      throw new Error(`Resend rechazó el envío: ${error.message}`);
    }
  }
}
