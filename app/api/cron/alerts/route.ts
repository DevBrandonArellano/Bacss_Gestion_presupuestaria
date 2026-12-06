import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/data/prisma";
import { syncBudgetAlerts } from "@/lib/data/repositories/alerts-repository";
import { withOrgContext } from "@/lib/data/with-org-context";
import { createNotificationService } from "@/lib/data/notifications/create-notification-service";

/**
 * Invocado por Vercel Cron (`vercel.json`) — evalúa el motor de alertas para
 * todas las organizaciones y persiste el resultado (Fase 9, §G/§J del plan).
 *
 * El envío por canales externos (Email vía Resend; WhatsApp queda para más
 * adelante) pasa por `NotificationService`, y se dispara **después** de que
 * `withOrgContext` cierre su transacción — `syncBudgetAlerts` solo devuelve
 * a quién notificar, nunca llama a Resend desde dentro de la transacción
 * (mantenerla abierta esperando una llamada de red es el anti-patrón que se
 * evita aquí). Sin `RESEND_API_KEY`, el correo se escribe en el log en
 * desarrollo/test y se omite en producción (ver `createNotificationService`);
 * en ningún caso rompe el cron.
 *
 * Vercel firma cada invocación con `Authorization: Bearer $CRON_SECRET`; sin
 * la variable configurada, la ruta rechaza toda solicitud (fail closed) en
 * vez de quedar abierta.
 */
export async function GET(request: NextRequest) {
  const cronSecret = process.env.CRON_SECRET;
  const authHeader = request.headers.get("authorization");

  if (!cronSecret || authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: "No autorizado." }, { status: 401 });
  }

  const organizations = await prisma.organization.findMany({ select: { id: true } });
  const notificationService = createNotificationService();

  let created = 0;
  let resolved = 0;
  let notified = 0;
  const errors: { organizationId: string; message: string }[] = [];

  for (const org of organizations) {
    try {
      const result = await withOrgContext(org.id, (tx) => syncBudgetAlerts(tx, org.id));
      created += result.created;
      resolved += result.resolved;

      for (const target of result.notifications) {
        const dispatches = await notificationService.send(target);
        notified += dispatches.filter((dispatch) => dispatch.sent).length;
      }
    } catch (error) {
      errors.push({ organizationId: org.id, message: error instanceof Error ? error.message : "Error desconocido" });
    }
  }

  return NextResponse.json({ organizations: organizations.length, created, resolved, notified, errors });
}
