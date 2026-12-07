import { redirect } from "next/navigation";
import { ArrowDownCircle, Banknote } from "lucide-react";
import { IncomeForm } from "@/components/incomes/income-form";
import { PageContainer } from "@/components/layout/page-container";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EditableItem } from "@/components/ui/editable-item";
import { EmptyState } from "@/components/ui/empty-state";
import { TransactionRow } from "@/components/ui/transaction-row";
import { SetupNeeded } from "@/components/ui/setup-needed";
import { ReadOnlyNotice } from "@/components/ui/read-only-notice";
import { can } from "@/lib/core/permissions";
import { getCurrentUserContext } from "@/lib/data/auth/get-current-user-context";
import { accountRepository } from "@/lib/data/repositories/account-repository";
import { categoryRepository } from "@/lib/data/repositories/category-repository";
import { incomeRepository } from "@/lib/data/repositories/income-repository";
import { withOrgContext } from "@/lib/data/with-org-context";
import { deleteIncomeAction } from "@/lib/data/incomes/actions";
import { formatDate, formatMoney, toDateInputValue } from "@/lib/format";

export default async function IncomesPage() {
  const context = await getCurrentUserContext();
  if (!context) redirect("/login");
  const canWrite = can(context.role, "movements:write");

  const [categories, accounts, incomes] = await withOrgContext(context.organizationId, async (tx) => [
    await categoryRepository.listByOrganization(tx, context.organizationId),
    await accountRepository.listOptions(tx, context.organizationId),
    await incomeRepository.listByOrganization(tx, context.organizationId),
  ] as const);

  const incomeCategories = categories.filter((c) => c.kind === "INCOME").map((c) => ({ id: c.id, name: c.name }));
  const total = incomes.reduce((sum, i) => sum + Number(i.amount), 0);

  return (
    <PageContainer>
      <PageHeader title="Ingresos" description="Todo lo que entra a tus cuentas." icon={<ArrowDownCircle />} />

      {!canWrite ? (
        <ReadOnlyNotice role={context.role} permission="movements:write" />
      ) : accounts.length === 0 || incomeCategories.length === 0 ? (
        <SetupNeeded
          icon={<Banknote />}
          action="registrar ingresos"
          missing={[
            ...(accounts.length === 0 ? [{ label: "Crear una cuenta", href: "/cuentas" }] : []),
            ...(incomeCategories.length === 0 ? [{ label: "Crear una categoría de ingreso (p. ej. Sueldo)", href: "/categorias#ingresos" }] : []),
          ]}
        />
      ) : (
        <IncomeForm categories={incomeCategories} accounts={accounts} />
      )}

      <Card>
        <CardHeader>
          <div className="flex flex-col gap-0.5">
            <CardTitle>Historial</CardTitle>
            <CardDescription>
              {incomes.length} {incomes.length === 1 ? "ingreso" : "ingresos"} · total {formatMoney(total)}
            </CardDescription>
          </div>
        </CardHeader>
        {incomes.length === 0 ? (
          <EmptyState icon={<Banknote />}>Todavía no registras ingresos.</EmptyState>
        ) : (
          <ul className="flex flex-col gap-1">
            {incomes.map((income) => (
              <EditableItem
                key={income.id}
                readOnly={!canWrite}
                id={income.id}
                itemLabel={income.description}
                deleteAction={deleteIncomeAction}
                deleteConfirm={`¿Eliminar "${income.description}" (${formatMoney(Number(income.amount))})? Se descontará de los ingresos y quedará registrado en la auditoría.`}
                edit={
                  <IncomeForm
                    categories={incomeCategories}
                    accounts={accounts}
                    income={{
                      id: income.id,
                      description: income.description,
                      amount: Number(income.amount),
                      date: toDateInputValue(income.date),
                      accountId: income.accountId,
                      categoryId: income.categoryId,
                    }}
                  />
                }
              >
                <TransactionRow
                  icon={<ArrowDownCircle />}
                  iconColor="var(--color-status-good)"
                  title={income.description}
                  meta={
                    <>
                      {formatDate(income.date)} · {income.category.name} · {income.account.name}
                    </>
                  }
                  amount={formatMoney(Number(income.amount))}
                  amountColor="var(--color-status-good)"
                />
              </EditableItem>
            ))}
          </ul>
        )}
      </Card>
    </PageContainer>
  );
}
