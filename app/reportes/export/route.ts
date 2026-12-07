import { NextResponse, type NextRequest } from "next/server";
import { toCsv } from "@/lib/core/reports/csv";
import { getCurrentUserContext } from "@/lib/data/auth/get-current-user-context";
import { parseReportFilters } from "@/lib/data/reports/filters";
import { reportRepository } from "@/lib/data/repositories/report-repository";
import { withOrgContext } from "@/lib/data/with-org-context";
import { getI18n } from "@/lib/i18n/server";

/**
 * Descarga en CSV los movimientos del reporte, con los mismos filtros que la
 * página. Requiere sesión y corre bajo RLS de la organización activa.
 */
export async function GET(request: NextRequest) {
  const context = await getCurrentUserContext();
  const { d } = await getI18n();
  if (!context) return NextResponse.json({ error: d.common.notAuthenticated }, { status: 401 });
  const t = d.reports.csv;

  const filters = parseReportFilters(Object.fromEntries(request.nextUrl.searchParams));
  const { movements } = await withOrgContext(context.organizationId, (tx) =>
    reportRepository.build(tx, context.organizationId, filters),
  );
  const csv = toCsv([
    [...t.headers],
    ...movements.map((m) => [
      m.date.toISOString().slice(0, 10),
      m.kind === "INCOME" ? t.income : t.expense,
      m.categoryName,
      m.subcategoryName ?? "",
      m.accountName,
      m.description,
      (m.kind === "INCOME" ? 1 : -1) * (m.amountCents / 100),
    ]),
  ]);

  // BOM: Excel abre el archivo como UTF-8 (tildes y ñ correctas).
  return new NextResponse(`﻿${csv}`, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${t.file}_${filters.fromIso}_${filters.toIso}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
