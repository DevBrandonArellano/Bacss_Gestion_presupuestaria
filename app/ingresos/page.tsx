import { redirect } from "next/navigation";
import { CreateIncomeForm } from "@/components/incomes/create-income-form";
import { getCurrentUserContext } from "@/lib/data/auth/get-current-user-context";
import { accountRepository } from "@/lib/data/repositories/account-repository";
import { categoryRepository } from "@/lib/data/repositories/category-repository";
import { incomeRepository } from "@/lib/data/repositories/income-repository";
import { withOrgContext } from "@/lib/data/with-org-context";

function formatMoney(amount: number): string {
  return `$${amount.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

// timeZone: "UTC" evita que un servidor en timezone negativo (America/*) muestre
// un dia antes: estas fechas son date-only, coercidas a medianoche UTC.
function formatDate(date: Date): string {
  return new Intl.DateTimeFormat("es", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "UTC" }).format(date);
}

export default async function IncomesPage() {
  const context = await getCurrentUserContext();
  if (!context) redirect("/login");

  const [categories, accounts, incomes] = await withOrgContext(context.organizationId, (tx) =>
    Promise.all([
      categoryRepository.listByOrganization(tx, context.organizationId),
      accountRepository.listByOrganization(tx, context.organizationId),
      incomeRepository.listByOrganization(tx, context.organizationId),
    ]),
  );

  const incomeCategories = categories.filter((c) => c.kind === "INCOME").map((c) => ({ id: c.id, name: c.name }));

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-8 p-8">
      <h1 className="text-2xl font-semibold">Ingresos</h1>

      {accounts.length === 0 || incomeCategories.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          Primero crea al menos una cuenta y una categoría de ingreso para poder registrar ingresos.
        </p>
      ) : (
        <CreateIncomeForm categories={incomeCategories} accounts={accounts} />
      )}

      <ul className="flex flex-col gap-2">
        {incomes.map((income) => (
          <li key={income.id} className="flex items-center justify-between rounded-lg border border-border p-3 text-sm">
            <div>
              <p className="font-medium">{income.description}</p>
              <p className="text-muted-foreground">
                {formatDate(income.date)} · {income.category.name} · {income.account.name}
              </p>
            </div>
            <span className="font-semibold">{formatMoney(Number(income.amount))}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
