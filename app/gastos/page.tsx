import { redirect } from "next/navigation";
import { ArrowUpCircle, Receipt } from "lucide-react";
import { ExpenseForm } from "@/components/expenses/expense-form";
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
import { expenseRepository } from "@/lib/data/repositories/expense-repository";
import { withOrgContext } from "@/lib/data/with-org-context";
import { deleteExpenseAction } from "@/lib/data/expenses/actions";
import { toDateInputValue } from "@/lib/format";
import { getI18n } from "@/lib/i18n/server";
import { interpolate, plural } from "@/lib/i18n/translate";

export default async function ExpensesPage() {
  const context = await getCurrentUserContext();
  if (!context) redirect("/login");
  const canWrite = can(context.role, "movements:write");
  const { d, f, locale } = await getI18n();
  const t = d.movements;

  const [categories, accounts, expenses] = await withOrgContext(context.organizationId, async (tx) => [
    await categoryRepository.listByOrganization(tx, context.organizationId),
    await accountRepository.listOptions(tx, context.organizationId),
    await expenseRepository.listByOrganization(tx, context.organizationId),
  ] as const);

  const expenseCategories = categories
    .filter((c) => c.kind === "EXPENSE")
    .map((c) => ({ id: c.id, name: c.name, subcategories: c.subcategories.map((s) => ({ id: s.id, name: s.name })) }));
  const total = expenses.reduce((sum, e) => sum + Number(e.amount), 0);

  return (
    <PageContainer>
      <PageHeader title={t.expenses.title} description={t.expenses.description} icon={<ArrowUpCircle />} />

      {!canWrite ? (
        <ReadOnlyNotice role={context.role} permission="movements:write" />
      ) : accounts.length === 0 || expenseCategories.length === 0 ? (
        <SetupNeeded
          icon={<Receipt />}
          action={t.expenses.setupAction}
          missing={[
            ...(accounts.length === 0 ? [{ label: t.setup.createAccount, href: "/cuentas" }] : []),
            ...(expenseCategories.length === 0 ? [{ label: t.setup.createExpenseCategory, href: "/categorias" }] : []),
          ]}
        />
      ) : (
        <ExpenseForm categories={expenseCategories} accounts={accounts} />
      )}

      <Card>
        <CardHeader>
          <div className="flex flex-col gap-0.5">
            <CardTitle>{t.history}</CardTitle>
            <CardDescription>
              {interpolate(t.summary, { count: plural(locale, t.expenses.count, expenses.length), total: f.money(total) })}
            </CardDescription>
          </div>
        </CardHeader>
        {expenses.length === 0 ? (
          <EmptyState icon={<Receipt />}>{t.expenses.empty}</EmptyState>
        ) : (
          <ul className="flex flex-col gap-1">
            {expenses.map((expense) => (
              <EditableItem
                key={expense.id}
                readOnly={!canWrite}
                id={expense.id}
                itemLabel={expense.description}
                deleteAction={deleteExpenseAction}
                deleteConfirm={interpolate(t.expenses.deleteConfirm, { name: expense.description, amount: f.money(Number(expense.amount)) })}
                edit={
                  <ExpenseForm
                    categories={expenseCategories}
                    accounts={accounts}
                    expense={{
                      id: expense.id,
                      description: expense.description,
                      amount: Number(expense.amount),
                      date: toDateInputValue(expense.date),
                      accountId: expense.accountId,
                      categoryId: expense.categoryId,
                      subcategoryId: expense.subcategoryId,
                      expenseType: expense.expenseType,
                    }}
                  />
                }
              >
                <TransactionRow
                  icon={<ArrowUpCircle />}
                  iconColor="var(--color-chart-2)"
                  title={expense.description}
                  meta={
                    <>
                      {f.date(expense.date)} · {expense.category.name}
                      {expense.subcategory ? ` / ${expense.subcategory.name}` : ""} · {expense.account.name}
                    </>
                  }
                  amount={f.money(Number(expense.amount))}
                />
              </EditableItem>
            ))}
          </ul>
        )}
      </Card>
    </PageContainer>
  );
}
