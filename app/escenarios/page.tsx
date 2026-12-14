import Link from "next/link";
import { redirect } from "next/navigation";
import { ChevronRight, FlaskConical } from "lucide-react";
import { PageContainer } from "@/components/layout/page-container";
import { PageHeader } from "@/components/layout/page-header";
import { ForecastPanel } from "@/components/scenarios/forecast-panel";
import { ScenarioBuilder } from "@/components/scenarios/scenario-builder";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { ReadOnlyNotice } from "@/components/ui/read-only-notice";
import { can } from "@/lib/core/permissions";
import { getCurrentUserContext } from "@/lib/data/auth/get-current-user-context";
import { EMPTY_ADJUSTMENTS } from "@/lib/core/scenarios/simulate";
import { forecastRepository } from "@/lib/data/repositories/forecast-repository";
import { scenarioRepository } from "@/lib/data/repositories/scenario-repository";
import { withOrgContext } from "@/lib/data/with-org-context";
import { todayDateOnly } from "@/lib/format";
import { getI18n } from "@/lib/i18n/server";
import { interpolate, plural } from "@/lib/i18n/translate";

export default async function ScenariosPage() {
  const context = await getCurrentUserContext();
  if (!context) redirect("/login");
  const canWrite = can(context.role, "scenarios:write");
  const { d, f, locale } = await getI18n();
  const t = d.scenarios;

  const [base, scenarios, forecastBase] = await withOrgContext(context.organizationId, async (tx) => [
    await scenarioRepository.currentBase(tx, context.organizationId),
    await scenarioRepository.list(tx, context.organizationId),
    await forecastRepository.base(tx, context.organizationId, todayDateOnly()),
  ] as const);

  return (
    <PageContainer>
      <PageHeader
        title={t.title}
        description={base ? interpolate(t.descriptionFor, { budget: base.budgetName }) : t.description}
        icon={<FlaskConical />}
      />
      {/* Sin permiso para guardar escenarios, o sin presupuesto vigente, la proyección se ve igual (sin ajustes). */}
      {canWrite && base && base.categories.length > 0 ? (
        <ScenarioBuilder base={base} forecastBase={forecastBase} />
      ) : (
        <>
          {!canWrite ? (
            <ReadOnlyNotice role={context.role} permission="scenarios:write" />
          ) : (
            <EmptyState icon={<FlaskConical />}>{t.needBudget}</EmptyState>
          )}
          <ForecastPanel base={forecastBase} adjustments={EMPTY_ADJUSTMENTS} />
        </>
      )}

      <Card>
        <CardHeader>
          <div className="flex flex-col gap-0.5">
            <CardTitle>{t.savedTitle}</CardTitle>
            <CardDescription>{t.savedDescription}</CardDescription>
          </div>
        </CardHeader>
        {scenarios.length === 0 ? (
          <EmptyState icon={<FlaskConical />}>{t.savedEmpty}</EmptyState>
        ) : (
          <ul className="flex flex-col gap-2" aria-label={t.savedTitle}>
            {scenarios.map((s) => (
              <li key={s.id}>
                <Link href={`/escenarios/${s.id}`} className="flex items-center justify-between gap-3 rounded-2xl p-3 neu-inset-sm hover:text-primary">
                  <span className="flex flex-col">
                    <span className="font-semibold">{s.name}</span>
                    <span className="text-xs text-muted-foreground">
                      {interpolate(t.listItem, { date: f.date(s.createdAt), budget: s.budgetName, amount: f.money(s.projectedBalanceCents / 100) })}
                      {s.exceededCount > 0 ? plural(locale, t.exceeded, s.exceededCount) : ""}
                    </span>
                  </span>
                  <ChevronRight aria-hidden className="size-4" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </PageContainer>
  );
}
