import { redirect } from "next/navigation";
import { CreateBudgetForm } from "@/components/budgets/create-budget-form";
import { getCurrentUserContext } from "@/lib/data/auth/get-current-user-context";
import { budgetRepository } from "@/lib/data/repositories/budget-repository";
import { categoryRepository } from "@/lib/data/repositories/category-repository";
import { withOrgContext } from "@/lib/data/with-org-context";

const PERIOD_LABELS: Record<string, string> = {
  MONTHLY: "Mensual",
  QUARTERLY: "Trimestral",
  SEMIANNUAL: "Semestral",
  ANNUAL: "Anual",
  CUSTOM: "Personalizado",
};

// timeZone: "UTC" evita que un servidor en timezone negativo (America/*) muestre
// un dia antes: estas fechas son date-only, coercidas a medianoche UTC.
function formatDate(date: Date): string {
  return new Intl.DateTimeFormat("es", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "UTC" }).format(date);
}

function formatMoney(amount: number): string {
  return `$${amount.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export default async function BudgetsPage() {
  const context = await getCurrentUserContext();
  if (!context) redirect("/login");

  const [budgets, categories] = await withOrgContext(context.organizationId, (tx) =>
    Promise.all([
      budgetRepository.listByOrganization(tx, context.organizationId),
      categoryRepository.listByOrganization(tx, context.organizationId),
    ]),
  );

  const expenseCategories = categories
    .filter((c) => c.kind === "EXPENSE")
    .map((c) => ({ id: c.id, name: c.name }));

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-8 p-8">
      <h1 className="text-2xl font-semibold">Presupuestos</h1>

      <CreateBudgetForm categories={expenseCategories} />

      <ul className="flex flex-col gap-4">
        {budgets.map((budget) => (
          <li key={budget.id} className="rounded-lg border border-border p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="font-medium">{budget.name}</p>
                <p className="text-sm text-muted-foreground">
                  {PERIOD_LABELS[budget.periodType]} · {formatDate(budget.startDate)} – {formatDate(budget.endDate)}
                </p>
              </div>
              <p className="font-semibold">{formatMoney(Number(budget.totalAmount))}</p>
            </div>
            <ul className="mt-3 flex flex-col gap-1 border-t border-border pt-3">
              {budget.allocations.map((allocation) => (
                <li key={allocation.id} className="flex items-center justify-between text-sm">
                  <span>{allocation.category.name}</span>
                  <span className="text-muted-foreground">{formatMoney(Number(allocation.amount))}</span>
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ul>
    </div>
  );
}
