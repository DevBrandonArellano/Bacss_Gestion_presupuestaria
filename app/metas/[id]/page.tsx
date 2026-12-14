import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowDownCircle, ArrowLeft, ArrowUpCircle, Target, Trash2 } from "lucide-react";
import { ContributionForm } from "@/components/goals/contribution-form";
import { goalHint } from "@/components/goals/goal-card";
import { GoalEditToggle } from "@/components/goals/goal-edit-toggle";
import { GOAL_STATUS_META } from "@/components/goals/goal-meta";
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
import { toDateInputValue, todayDateOnly } from "@/lib/format";
import { getI18n } from "@/lib/i18n/server";
import { interpolate } from "@/lib/i18n/translate";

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
  const i18n = await getI18n();
  const { d, f } = i18n;
  const t = d.goals.detail;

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
        <ArrowLeft className="size-4" aria-hidden /> {d.goals.title}
      </Link>
      <PageHeader
        title={goal.name}
        description={`${d.goals.priorityLine[goal.priority]}${goal.targetDate ? interpolate(d.goals.forDate, { date: f.date(goal.targetDate) }) : ""}`}
        icon={<Target />}
      />

      <section className="flex flex-col gap-4 rounded-3xl p-5 neu-raised sm:p-6" aria-label={t.progress}>
        <div className="flex flex-wrap items-baseline justify-between gap-2 tabular-nums">
          <span data-testid="goal-current" className="text-3xl font-extrabold">
            {f.money(goal.currentAmount)}
          </span>
          <span className="text-sm text-muted-foreground">
            {interpolate(d.goals.ofTarget, { amount: f.money(goal.targetAmount) })} · <span data-testid="goal-percent">{progress.percent}%</span> ·{" "}
            <span className="font-bold" style={{ color: status.color }}>
              {d.goals.status[goal.progress.status]}
            </span>
          </span>
        </div>
        <GoalProgressBar name={goal.name} percent={progress.percent} color={status.color} />
        <p className="text-sm">{goalHint(goal, i18n)}</p>
        <dl className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-3">
          <div className="rounded-2xl p-3 neu-inset-sm">
            <dt className="text-xs text-muted-foreground">{t.remaining}</dt>
            <dd className="font-bold tabular-nums">{f.money(fromCents(progress.remainingCents))}</dd>
          </div>
          <div className="rounded-2xl p-3 neu-inset-sm">
            <dt className="text-xs text-muted-foreground">{t.pace}</dt>
            <dd className="font-bold tabular-nums">{interpolate(t.perMonth, { amount: f.money(fromCents(progress.monthlyPaceCents)) })}</dd>
          </div>
          <div className="rounded-2xl p-3 neu-inset-sm">
            <dt className="text-xs text-muted-foreground">{t.needed}</dt>
            <dd className="font-bold tabular-nums">
              {progress.monthlyNeededCents === null ? t.noDate : f.money(fromCents(progress.monthlyNeededCents))}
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
            confirm={t.deleteConfirm}
            confirmLabel={t.deleteYes}
          >
            <Trash2 aria-hidden /> {t.delete}
          </ConfirmActionButton>
        </div>
        ) : null}
      </section>

      <Card>
        <CardHeader>
          <div className="flex flex-col gap-0.5">
            <CardTitle>{t.contributeTitle}</CardTitle>
            <CardDescription>{t.contributeDescription}</CardDescription>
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
          <CardTitle>{t.history}</CardTitle>
        </CardHeader>
        {goal.contributions.length === 0 ? (
          <EmptyState icon={<Target />}>{t.noHistory}</EmptyState>
        ) : (
          <ul className="flex flex-col gap-2" aria-label={t.historyLabel}>
            {goal.contributions.map((c) => (
              <li key={c.id} className="flex flex-col gap-2 rounded-2xl p-3 sm:flex-row sm:items-center">
                <div className="min-w-0 flex-1">
                  <TransactionRow
                    icon={c.amount >= 0 ? <ArrowDownCircle /> : <ArrowUpCircle />}
                    iconColor={c.amount >= 0 ? "var(--color-status-good)" : "var(--color-chart-2)"}
                    title={c.note ?? (c.amount >= 0 ? t.deposit : t.withdrawal)}
                    meta={f.date(c.date)}
                    amount={c.amount >= 0 ? `+${f.money(c.amount)}` : f.money(c.amount)}
                    amountColor={c.amount >= 0 ? "var(--color-status-good)" : undefined}
                  />
                </div>
                {canWrite ? (
                <ConfirmActionButton
                  action={deleteContributionAction}
                  id={c.id}
                  variant="ghost"
                  confirm={t.deleteEntryConfirm}
                  confirmLabel={t.deleteEntryYes}
                >
                  <Trash2 aria-hidden /> {t.deleteEntry}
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
