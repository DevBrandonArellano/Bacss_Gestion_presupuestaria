import { Resend } from "resend";
import { NotificationService } from "@/lib/core/notifications/notification-service";
import { prisma } from "@/lib/data/prisma";
import { ResendEmailProvider } from "@/lib/data/notifications/resend-email-provider";
import { PrismaNotificationPreferenceResolver } from "@/lib/data/notifications/prisma-notification-preference-resolver";

/**
 * Ensambla un `NotificationService` real. Sin `RESEND_API_KEY` configurada,
 * arma el servicio sin ningún provider (no rompe: simplemente no hay ningún
 * canal externo activo) — mismo patrón que la persistencia remota opcional
 * de Supabase en `Bacss_Calculadora_finanzas` (ADR 0013 de ese proyecto):
 * la ausencia de credenciales degrada la funcionalidad, nunca tira la app.
 */
export function createNotificationService(): NotificationService {
  const apiKey = process.env.RESEND_API_KEY;
  const fromEmail = process.env.RESEND_FROM_EMAIL ?? "alertas@gestion-presupuestaria.app";

  const providers = apiKey
    ? [
        new ResendEmailProvider({
          client: new Resend(apiKey),
          fromEmail,
          resolveUserEmail: async (userId) => {
            const user = await prisma.user.findUnique({ where: { id: userId }, select: { email: true } });
            return user?.email ?? null;
          },
        }),
      ]
    : [];

  return new NotificationService(providers, new PrismaNotificationPreferenceResolver(prisma));
}
