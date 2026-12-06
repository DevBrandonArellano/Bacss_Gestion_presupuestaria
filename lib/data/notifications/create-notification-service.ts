import { Resend } from "resend";
import { NotificationService } from "@/lib/core/notifications/notification-service";
import type { NotificationProvider } from "@/lib/core/notifications/notification-provider";
import { prisma } from "@/lib/data/prisma";
import { LogEmailProvider } from "@/lib/data/notifications/log-email-provider";
import { ResendEmailProvider } from "@/lib/data/notifications/resend-email-provider";
import { PrismaNotificationPreferenceResolver } from "@/lib/data/notifications/prisma-notification-preference-resolver";

async function resolveUserEmail(userId: string): Promise<string | null> {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { email: true } });
  return user?.email ?? null;
}

/**
 * Canal de correo según el entorno:
 * - con `RESEND_API_KEY`: Resend real;
 * - sin clave en desarrollo/test: el correo se escribe en el log del servidor;
 * - sin clave en producción: sin canal de correo (se avisa en el log). La
 *   ausencia de credenciales degrada la funcionalidad, nunca tira la app.
 */
function emailProviders(): NotificationProvider[] {
  const apiKey = process.env.RESEND_API_KEY;
  if (apiKey) {
    return [
      new ResendEmailProvider({
        client: new Resend(apiKey),
        fromEmail: process.env.RESEND_FROM_EMAIL || "alertas@gestion-presupuestaria.app",
        resolveUserEmail,
      }),
    ];
  }
  if (process.env.NODE_ENV !== "production") return [new LogEmailProvider({ resolveUserEmail })];
  console.warn("[notificaciones] RESEND_API_KEY no configurada: las alertas por correo están desactivadas.");
  return [];
}

/** Ensambla un `NotificationService` real (canales externos + preferencias de cada persona). */
export function createNotificationService(): NotificationService {
  return new NotificationService(emailProviders(), new PrismaNotificationPreferenceResolver(prisma));
}
