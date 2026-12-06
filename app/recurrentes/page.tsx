import { redirect } from "next/navigation";
import { ArrowDownCircle, ArrowUpCircle, CalendarClock, Pause, Play, Repeat, SkipForward, Trash2 } from "lucide-react";
import { PageContainer } from "@/components/layout/page-container";
import { PageHeader } from "@/components/layout/page-header";
import { ConfirmOccurrenceForm } from "@/components/recurring/confirm-occurrence-form";
import { RecurringForm } from "@/components/recurring/recurring-form";
import { FREQUENCY_LABEL } from "@/components/recurring/recurring-meta";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ConfirmActionButton } from "@/components/ui/confirm-action-button";
import { EmptyState } from "@/components/ui/empty-state";
import { TransactionRow } from "@/components/ui/transaction-row";
import { ReadOnlyNotice } from "@/components/ui/read-only-notice";
import { can } from "@/lib/core/permissions";
import { getCurrentUserContext } from "@/lib/data/auth/get-current-user-context";
import {
  deleteRecurringRuleAction,
  pauseRecurringRuleAction,
  resumeRecurringRuleAction,
  skipOccurrenceAction,
} from "@/lib/data/recurring/actions";
import { accountRepository } from "@/lib/data/repositories/account-repository";
import { categoryRepository } from "@/lib/data/repositories/category-repository";
import { recurringRepository } from "@/lib/data/repositories/recurring-repository";
import { withOrgContext } from "@/lib/data/with-org-context";
import { formatDate, formatMoney, toDateInputValue, todayDateOnly } from "@/lib/format";
import { cn } from "@/lib/utils";

const TYPE_META = {
  EXPENSE: { icon: <ArrowUpCircle />, color: "var(--color-chart-2)", sign: "−" },
  INCOME: { icon: <ArrowDownCircle />, color: "var(--color-status-good)", sign: "+" },
} as const;

export default async function RecurringPage() {
  const context = await getCurrentUserContext();
  if (!context) redirect("/login");
  const canEditRules = can(context.role, "catalog:write");
  const canConfirm = can(context.role, "movements:write");

  const [rules, pending, categories, accounts] = await withOrgContext(context.organizationId, async (tx) => [
    await recurringRepository.list(tx, context.organizationId),
    await recurringRepository.listPending(tx, context.organizationId),
    await categoryRepository.listByOrganization(tx, context.organizationId),
    await accountRepository.listOptions(tx, context.organizationId),
  ] as const);

  const expenseCategories = categories
    .filter((c) => c.kind === "EXPENSE")
    .map((c) => ({ id: c.id, name: c.name, subcategories: c.subcategories.map((s) => ({ id: s.id, name: s.name })) }));
  const incomeCategories = categories.filter((c) => c.kind === "INCOME").map((c) => ({ id: c.id, name: c.name }));

  return (
    <PageContainer>
      <PageHeader
        title="Recurrentes"
        description="Gastos e ingresos que se repiten. Se generan cada día a primera hora."
        icon={<Repeat />}
      />

      {pending.length > 0 ? (
        <Card>
          <CardHeader>
            <div className="flex flex-col gap-0.5">
              <CardTitle>Por confirmar ({pending.length})</CardTitle>
              <CardDescription>Revisa el monto y confirma, u omite si esta vez no aplica.</CardDescription>
            </div>
          </CardHeader>
          <ul className="flex flex-col gap-2" aria-label="Movimientos por confirmar">
            {pending.map((occurrence) => {
              const meta = TYPE_META[occurrence.type];
              return (
                <li key={occurrence.id} className="flex flex-col gap-3 rounded-2xl p-3 neu-inset-sm sm:flex-row sm:items-center">
                  <div className="min-w-0 flex-1">
                    <TransactionRow
                      icon={<CalendarClock />}
                      iconColor={meta.color}
                      title={occurrence.description}
                      meta={`${occurrence.type === "EXPENSE" ? "Gasto" : "Ingreso"} del ${formatDate(occurrence.dueDate)}`}
                      amount={`${meta.sign}${formatMoney(occurrence.amount)}`}
                    />
                  </div>
                  {canConfirm ? (
                  <div className="flex flex-wrap items-start gap-2">
                    <ConfirmOccurrenceForm id={occurrence.id} amount={occurrence.amount} label={occurrence.description} />
                    <ConfirmActionButton action={skipOccurrenceAction} id={occurrence.id} variant="ghost">
                      <SkipForward aria-hidden /> Omitir
                    </ConfirmActionButton>
                  </div>
                  ) : null}
                </li>
              );
            })}
          </ul>
        </Card>
      ) : null}

      {canEditRules ? (
      <RecurringForm
        accounts={accounts}
        expenseCategories={expenseCategories}
        incomeCategories={incomeCategories}
        today={toDateInputValue(todayDateOnly())}
      />
      ) : (
        <ReadOnlyNotice role={context.role} permission="catalog:write" />
      )}

      {rules.length === 0 ? (
        <EmptyState icon={<Repeat />}>Todavía no tienes reglas recurrentes.</EmptyState>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle>Reglas</CardTitle>
          </CardHeader>
          <ul className="flex flex-col gap-2" aria-label="Reglas recurrentes">
            {rules.map((rule) => {
              const meta = TYPE_META[rule.type];
              return (
                <li
                  key={rule.id}
                  className={cn("flex flex-col gap-3 rounded-2xl p-3 sm:flex-row sm:items-center", !rule.isActive && "opacity-70")}
                >
                  <div className="min-w-0 flex-1">
                    <TransactionRow
                      icon={meta.icon}
                      iconColor={meta.color}
                      title={rule.description}
                      meta={`${FREQUENCY_LABEL[rule.frequency]} · ${rule.categoryName} · ${rule.accountName} · ${
                        rule.isActive ? `próxima: ${formatDate(rule.nextRunDate)}` : "en pausa"
                      }${rule.autoConfirm ? "" : " · pide confirmación"}`}
                      amount={`${meta.sign}${formatMoney(rule.amount)}`}
                    />
                  </div>
                  {canEditRules ? (
                  <div className="flex flex-wrap gap-2">
                    {rule.isActive ? (
                      <ConfirmActionButton action={pauseRecurringRuleAction} id={rule.id} variant="ghost">
                        <Pause aria-hidden /> Pausar
                      </ConfirmActionButton>
                    ) : (
                      <ConfirmActionButton action={resumeRecurringRuleAction} id={rule.id} variant="ghost">
                        <Play aria-hidden /> Reanudar
                      </ConfirmActionButton>
                    )}
                    <ConfirmActionButton
                      action={deleteRecurringRuleAction}
                      id={rule.id}
                      variant="ghost"
                      confirm="Se borra la regla; los movimientos que ya generó se conservan."
                      confirmLabel="Sí, eliminar regla"
                    >
                      <Trash2 aria-hidden /> Eliminar
                    </ConfirmActionButton>
                  </div>
                  ) : null}
                </li>
              );
            })}
          </ul>
        </Card>
      )}
    </PageContainer>
  );
}
