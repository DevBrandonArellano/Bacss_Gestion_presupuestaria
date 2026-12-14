import { NextResponse, type NextRequest } from "next/server";
import { isAuthorizedCronRequest } from "@/lib/data/cron/authorize";
import { prisma } from "@/lib/data/prisma";
import { recurringRepository } from "@/lib/data/repositories/recurring-repository";
import { withOrgContext } from "@/lib/data/with-org-context";
import { todayDateOnly } from "@/lib/format";

/**
 * Invocado por Vercel Cron (`vercel.json`) una vez al día: genera los gastos e
 * ingresos recurrentes vencidos de cada organización. Es idempotente (ver
 * `recurringRepository.runDue`): correrlo dos veces el mismo día no duplica.
 * Cada organización va en su propia transacción; si una falla, las demás siguen.
 */
export async function GET(request: NextRequest) {
  if (!isAuthorizedCronRequest(request.headers.get("authorization"))) {
    return NextResponse.json({ error: "No autorizado." }, { status: 401 });
  }

  const organizations = await prisma.organization.findMany({ select: { id: true } });
  const today = todayDateOnly();
  const totals = { generated: 0, confirmed: 0, pending: 0 };
  const errors: { organizationId: string; message: string }[] = [];

  for (const org of organizations) {
    try {
      const result = await withOrgContext(org.id, (tx) => recurringRepository.runDue(tx, org.id, today));
      totals.generated += result.generated;
      totals.confirmed += result.confirmed;
      totals.pending += result.pending;
    } catch (error) {
      errors.push({ organizationId: org.id, message: error instanceof Error ? error.message : "Error desconocido" });
    }
  }

  return NextResponse.json({ organizations: organizations.length, ...totals, errors });
}
