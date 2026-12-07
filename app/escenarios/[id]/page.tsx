import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, FlaskConical, Trash2 } from "lucide-react";
import { PageContainer } from "@/components/layout/page-container";
import { PageHeader } from "@/components/layout/page-header";
import { ForecastPanel } from "@/components/scenarios/forecast-panel";
import { ScenarioTable } from "@/components/scenarios/scenario-table";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ConfirmActionButton } from "@/components/ui/confirm-action-button";
import { can } from "@/lib/core/permissions";
import { getCurrentUserContext } from "@/lib/data/auth/get-current-user-context";
import { RecordNotFoundError } from "@/lib/data/errors";
import { forecastRepository } from "@/lib/data/repositories/forecast-repository";
import { scenarioRepository } from "@/lib/data/repositories/scenario-repository";
import { deleteScenarioAction } from "@/lib/data/scenarios/actions";
import { withOrgContext } from "@/lib/data/with-org-context";
import { todayDateOnly } from "@/lib/format";
import { getI18n } from "@/lib/i18n/server";
import { interpolate } from "@/lib/i18n/translate";

export default async function ScenarioPage({ params }: PageProps<"/escenarios/[id]">) {
  const { id } = await params;
  const context = await getCurrentUserContext();
  if (!context) redirect("/login");
  const { d, f } = await getI18n();
  const t = d.scenarios;

  const [scenario, forecastBase] = await withOrgContext(context.organizationId, async (tx) => [
    await scenarioRepository.get(tx, context.organizationId, id),
    await forecastRepository.base(tx, context.organizationId, todayDateOnly()),
  ] as const).catch(
    (error: unknown) => {
      if (error instanceof RecordNotFoundError) notFound();
      throw error;
    },
  );

  return (
    <PageContainer>
      <Link href="/escenarios" className="inline-flex w-fit items-center gap-1 text-sm font-semibold text-muted-foreground hover:text-primary">
        <ArrowLeft aria-hidden className="size-4" /> {t.title}
      </Link>
      <PageHeader title={scenario.name} description={interpolate(t.savedOn, { date: f.date(scenario.createdAt), budget: scenario.budgetName })} icon={<FlaskConical />} />

      <Card>
        <CardHeader>
          <div className="flex flex-col gap-0.5">
            <CardTitle>{t.atSaveTitle}</CardTitle>
            <CardDescription>{t.atSaveDescription}</CardDescription>
          </div>
        </CardHeader>
        <ScenarioTable result={scenario.saved} caption={t.atSaveCaption} />
      </Card>

      <Card>
        <CardHeader>
          <div className="flex flex-col gap-0.5">
            <CardTitle>{t.todayTitle}</CardTitle>
            <CardDescription>{t.todayDescription}</CardDescription>
          </div>
        </CardHeader>
        {scenario.current ? (
          <ScenarioTable result={scenario.current} caption={t.todayCaption} />
        ) : (
          <p className="text-sm text-muted-foreground">{t.noBudgetToday}</p>
        )}
      </Card>

      <ForecastPanel base={forecastBase} adjustments={scenario.adjustments} />

      {can(context.role, "scenarios:write") ? (
      <ConfirmActionButton action={deleteScenarioAction} id={scenario.id} variant="ghost" confirm={t.deleteConfirm} confirmLabel={t.deleteYes}>
        <Trash2 aria-hidden /> {t.delete}
      </ConfirmActionButton>
      ) : null}
    </PageContainer>
  );
}
