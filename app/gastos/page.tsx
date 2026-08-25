import { redirect } from "next/navigation";
import { CreateExpenseForm } from "@/components/expenses/create-expense-form";
import { getCurrentUserContext } from "@/lib/data/auth/get-current-user-context";
import { accountRepository } from "@/lib/data/repositories/account-repository";
import { categoryRepository } from "@/lib/data/repositories/category-repository";
import { expenseRepository } from "@/lib/data/repositories/expense-repository";
import { withOrgContext } from "@/lib/data/with-org-context";

function formatMoney(amount: number): string {
  return `$${amount.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

// timeZone: "UTC" evita que un servidor en timezone negativo (America/*) muestre
// un dia antes: estas fechas son date-only, coercidas a medianoche UTC.
function formatDate(date: Date): string {
  return new Intl.DateTimeFormat("es", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "UTC" }).format(date);
}

export default async function ExpensesPage() {
  const context = await getCurrentUserContext();
  if (!context) redirect("/login");

  const [categories, accounts, expenses] = await withOrgContext(context.organizationId, (tx) =>
    Promise.all([
      categoryRepository.listByOrganization(tx, context.organizationId),
      accountRepository.listByOrganization(tx, context.organizationId),
      expenseRepository.listByOrganization(tx, context.organizationId),
    ]),
  );

  const expenseCategories = categories
    .filter((c) => c.kind === "EXPENSE")
    .map((c) => ({ id: c.id, name: c.name, subcategories: c.subcategories.map((s) => ({ id: s.id, name: s.name })) }));

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-8 p-8">
      <h1 className="text-2xl font-semibold">Gastos</h1>

      {accounts.length === 0 || expenseCategories.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          Primero crea al menos una cuenta y una categoría de gasto para poder registrar gastos.
        </p>
      ) : (
        <CreateExpenseForm categories={expenseCategories} accounts={accounts} />
      )}

      <ul className="flex flex-col gap-2">
        {expenses.map((expense) => (
          <li key={expense.id} className="flex items-center justify-between rounded-lg border border-border p-3 text-sm">
            <div>
              <p className="font-medium">{expense.description}</p>
              <p className="text-muted-foreground">
                {formatDate(expense.date)} · {expense.category.name}
                {expense.subcategory ? ` / ${expense.subcategory.name}` : ""} · {expense.account.name}
              </p>
            </div>
            <span className="font-semibold">{formatMoney(Number(expense.amount))}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
