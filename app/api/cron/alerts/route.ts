import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/data/prisma";
import { syncBudgetAlerts } from "@/lib/data/repositories/alerts-repository";
import { withOrgContext } from "@/lib/data/with-org-context";

/**
 * Invocado por Vercel Cron (`vercel.json`) — evalúa el motor de alertas para
 * todas las organizaciones y persiste el resultado (Fase 9, §G/§J del plan).
 * Nunca dispara notificaciones fuera de in-app: Email/WhatsApp quedan para
 * cuando exista un `NotificationProvider` real (§I, §M).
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

  let created = 0;
  let resolved = 0;
  const errors: { organizationId: string; message: string }[] = [];

  for (const org of organizations) {
    try {
      const result = await withOrgContext(org.id, (tx) => syncBudgetAlerts(tx, org.id));
      created += result.created;
      resolved += result.resolved;
    } catch (error) {
      errors.push({ organizationId: org.id, message: error instanceof Error ? error.message : "Error desconocido" });
    }
  }

  return NextResponse.json({ organizations: organizations.length, created, resolved, errors });
}
