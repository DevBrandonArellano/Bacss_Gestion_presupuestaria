import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowDownCircle, ArrowLeft, ArrowUpCircle, Target, Trash2 } from "lucide-react";
import { ContributionForm } from "@/components/goals/contribution-form";
import { goalHint } from "@/components/goals/goal-card";
import { GoalEditToggle } from "@/components/goals/goal-edit-toggle";
import { GOAL_PRIORITY_LABEL, GOAL_STATUS_META } from "@/components/goals/goal-meta";
import { GoalProgressBar } from "@/components/goals/goal-progress-bar";
import { PageContainer } from "@/components/layout/page-container";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ConfirmActionButton } from "@/components/ui/confirm-action-button";
import { EmptyState } from "@/components/ui/empty-state";
import { TransactionRow } from "@/components/ui/transaction-row";
import { fromCents } from "@/lib/core/money";
import { ReadOnlyNotice } from "@/components/ui/read-only-notice";
import { can } from "@/lib/core/permissions";
import { getCurrentUserContext } from "@/lib/data/auth/get-current-user-context";
import { RecordNotFoundError } from "@/lib/data/errors";
import { deleteContributionAction, deleteGoalAction } from "@/lib/data/goals/actions";
import { goalRepository } from "@/lib/data/repositories/goal-repository";
import { withOrgContext } from "@/lib/data/with-org-context";
import { formatDate, formatMoney, toDateInputValue, todayDateOnly } from "@/lib/format";

async function loadGoal(organizationId: string, id: string, today: Date) {
  try {
    return await withOrgContext(organizationId, (tx) => goalRepository.getWithHistory(tx, organizationId, id, today));
  } catch (error) {
    if (error instanceof RecordNotFoundError) notFound();
    throw error;
  }
}

export default async function GoalDetailPage(props: PageProps<"/metas/[id]">) {
  const context = await getCurrentUserContext();
  if (!context) redirect("/login");
  const canWrite = can(context.role, "goals:write");

  const { id } = await props.params;
  const today = todayDateOnly();
  const goal = await loadGoal(context.organizationId, id, today);
  const status = GOAL_STATUS_META[goal.progress.status];
  const { progress } = goal;

  return (
    <PageContainer>
      <Link
        href="/metas"
        className="flex w-fit items-center gap-1.5 text-sm font-semibold text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" aria-hidden /> Metas
      </Link>
      <PageHeader
        title={goal.name}
        description={`Prioridad ${GOAL_PRIORITY_LABEL[goal.priority].toLowerCase()}${goal.targetDate ? ` · para el ${formatDate(goal.targetDate)}` : ""}`}
        icon={<Target />}
      />

      <section className="flex flex-col gap-4 rounded-3xl p-5 neu-raised sm:p-6" aria-label="Progreso de la meta">
        <div className="flex flex-wrap items-baseline justify-between gap-2 tabular-nums">
          <span data-testid="goal-current" className="text-3xl font-extrabold">
            {formatMoney(goal.currentAmount)}
          </span>
          <span className="text-sm text-muted-foreground">
            de {formatMoney(goal.targetAmount)} · <span data-testid="goal-percent">{progress.percent}%</span> ·{" "}
            <span className="font-bold" style={{ color: status.color }}>
              {status.label}
            </span>
          </span>
        </div>
        <GoalProgressBar name={goal.name} percent={progress.percent} color={status.color} />
        <p className="text-sm">{goalHint(goal)}</p>
        <dl className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-3">
          <div className="rounded-2xl p-3 neu-inset-sm">
            <dt className="text-xs text-muted-foreground">Falta</dt>
            <dd className="font-bold tabular-nums">{formatMoney(fromCents(progress.remainingCents))}</dd>
          </div>
          <div className="rounded-2xl p-3 neu-inset-sm">
            <dt className="text-xs text-muted-foreground">Ritmo (últimos 3 meses)</dt>
            <dd className="font-bold tabular-nums">{formatMoney(fromCents(progress.monthlyPaceCents))} / mes</dd>
          </div>
          <div className="rounded-2xl p-3 neu-inset-sm">
            <dt className="text-xs text-muted-foreground">Necesario por mes</dt>
            <dd className="font-bold tabular-nums">
              {progress.monthlyNeededCents === null ? "Sin fecha meta" : formatMoney(fromCents(progress.monthlyNeededCents))}
            </dd>
          </div>
        </dl>
        {canWrite ? (
        <div className="flex flex-wrap items-start gap-2">
          <GoalEditToggle
            goal={{ id: goal.id, name: goal.name, targetAmount: goal.targetAmount, targetDate: goal.targetDate, priority: goal.priority }}
          />
          <ConfirmActionButton
            action={deleteGoalAction}
            id={goal.id}
            confirm="Se borrará la meta con todo su historial de aportes. Tus cuentas no cambian."
            confirmLabel="Sí, eliminar meta"
          >
            <Trash2 aria-hidden /> Eliminar meta
          </ConfirmActionButton>
        </div>
        ) : null}
      </section>

      <Card>
        <CardHeader>
          <div className="flex flex-col gap-0.5">
            <CardTitle>Registrar aporte o retiro</CardTitle>
            <CardDescription>Los aportes son un registro de lo que apartas; no mueven dinero entre tus cuentas.</CardDescription>
          </div>
        </CardHeader>
        {canWrite ? (
          <ContributionForm goalId={goal.id} today={toDateInputValue(today)} />
        ) : (
          <ReadOnlyNotice role={context.role} permission="goals:write" />
        )}
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Historial</CardTitle>
        </CardHeader>
        {goal.contributions.length === 0 ? (
          <EmptyState icon={<Target />}>Aún no hay aportes.</EmptyState>
        ) : (
          <ul className="flex flex-col gap-2" aria-label="Historial de aportes">
            {goal.contributions.map((c) => (
              <li key={c.id} className="flex flex-col gap-2 rounded-2xl p-3 sm:flex-row sm:items-center">
                <div className="min-w-0 flex-1">
                  <TransactionRow
                    icon={c.amount >= 0 ? <ArrowDownCircle /> : <ArrowUpCircle />}
                    iconColor={c.amount >= 0 ? "var(--color-status-good)" : "var(--color-chart-2)"}
                    title={c.note ?? (c.amount >= 0 ? "Aporte" : "Retiro")}
                    meta={formatDate(c.date)}
                    amount={c.amount >= 0 ? `+${formatMoney(c.amount)}` : formatMoney(c.amount)}
                    amountColor={c.amount >= 0 ? "var(--color-status-good)" : undefined}
                  />
                </div>
                {canWrite ? (
                <ConfirmActionButton
                  action={deleteContributionAction}
                  id={c.id}
                  variant="ghost"
                  confirm="¿Borrar este movimiento de la meta?"
                  confirmLabel="Sí, borrar"
                >
                  <Trash2 aria-hidden /> Borrar
                </ConfirmActionButton>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </Card>
    </PageContainer>
  );
}
