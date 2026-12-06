import { redirect } from "next/navigation";
import { CalendarDays, PiggyBank } from "lucide-react";
import { BudgetForm } from "@/components/budgets/budget-form";
import { PageContainer } from "@/components/layout/page-container";
import { PageHeader } from "@/components/layout/page-header";
import { EditableItem } from "@/components/ui/editable-item";
import { EmptyState } from "@/components/ui/empty-state";
import { ReadOnlyNotice } from "@/components/ui/read-only-notice";
import { can } from "@/lib/core/permissions";
import { getCurrentUserContext } from "@/lib/data/auth/get-current-user-context";
import { deleteBudgetAction } from "@/lib/data/budgets/actions";
import { budgetRepository } from "@/lib/data/repositories/budget-repository";
import { categoryRepository } from "@/lib/data/repositories/category-repository";
import { withOrgContext } from "@/lib/data/with-org-context";
import { formatDate, formatMoney, toDateInputValue } from "@/lib/format";

const PERIOD_LABELS: Record<string, string> = {
  MONTHLY: "Mensual",
  QUARTERLY: "Trimestral",
  SEMIANNUAL: "Semestral",
  ANNUAL: "Anual",
  CUSTOM: "Personalizado",
};

export default async function BudgetsPage() {
  const context = await getCurrentUserContext();
  if (!context) redirect("/login");
  const canWrite = can(context.role, "budgets:write");

  const [budgets, categories] = await withOrgContext(context.organizationId, async (tx) => [
    await budgetRepository.listByOrganization(tx, context.organizationId),
    await categoryRepository.listByOrganization(tx, context.organizationId),
  ] as const);

  const expenseCategories = categories
    .filter((c) => c.kind === "EXPENSE")
    .map((c) => ({ id: c.id, name: c.name }));

  return (
    <PageContainer>
      <PageHeader
        title="Presupuestos"
        description="Planifica cuánto gastar por período y por categoría."
        icon={<PiggyBank />}
      />

      {canWrite ? <BudgetForm categories={expenseCategories} /> : <ReadOnlyNotice role={context.role} permission="budgets:write" />}

      {budgets.length === 0 ? (
        <EmptyState icon={<PiggyBank />}>Aún no tienes presupuestos. Crea el primero con el formulario de arriba.</EmptyState>
      ) : (
        <ul className="grid grid-cols-1 gap-6 md:grid-cols-2">
          {budgets.map((budget) => {
            const total = Number(budget.totalAmount);
            const allocated = budget.allocations.reduce((sum, a) => sum + Number(a.amount), 0);
            const allocatedPercent = total > 0 ? Math.min(100, (allocated / total) * 100) : 0;
            return (
              <EditableItem
                key={budget.id}
                readOnly={!canWrite}
                id={budget.id}
                itemLabel={budget.name}
                deleteAction={deleteBudgetAction}
                deleteConfirm={`¿Eliminar el presupuesto "${budget.name}" y sus asignaciones? Los gastos registrados no se borran.`}
                className="rounded-3xl p-5 neu-raised sm:p-6 data-[editing=true]:md:col-span-2"
                actionsAlign="start"
                edit={
                  <BudgetForm
                    categories={expenseCategories}
                    budget={{
                      id: budget.id,
                      name: budget.name,
                      periodType: budget.periodType,
                      startDate: toDateInputValue(budget.startDate),
                      endDate: toDateInputValue(budget.endDate),
                      totalAmount: total,
                      allowFlexible: budget.allowFlexible,
                      allocations: budget.allocations.map((a) => ({
                        categoryId: a.categoryId,
                        categoryName: a.category.name,
                        amount: Number(a.amount),
                      })),
                    }}
                  />
                }
              >
                <div className="flex flex-col gap-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 flex-col gap-1">
                      <p className="truncate text-base font-bold">{budget.name}</p>
                      <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                        <CalendarDays className="size-3.5" aria-hidden />
                        {PERIOD_LABELS[budget.periodType]} · {formatDate(budget.startDate)} – {formatDate(budget.endDate)}
                      </p>
                    </div>
                    <p className="rounded-full px-3 py-1 text-sm font-extrabold tabular-nums text-primary neu-inset-sm">
                      {formatMoney(total)}
                    </p>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full neu-inset-sm" aria-hidden>
                    <div className="h-full rounded-full neu-accent" style={{ width: `${allocatedPercent}%` }} />
                  </div>
                  <ul className="flex flex-col gap-2 rounded-2xl p-3.5 neu-inset-sm">
                    {budget.allocations.map((allocation) => (
                      <li key={allocation.id} className="flex items-center justify-between text-sm">
                        <span>{allocation.category.name}</span>
                        <span className="font-semibold tabular-nums text-muted-foreground">
                          {formatMoney(Number(allocation.amount))}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              </EditableItem>
            );
          })}
        </ul>
      )}
    </PageContainer>
  );
}
