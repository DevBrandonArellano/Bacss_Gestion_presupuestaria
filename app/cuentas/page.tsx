import Link from "next/link";
import { redirect } from "next/navigation";
import { ArchiveRestore, ArrowRightLeft, ChevronRight, Wallet } from "lucide-react";
import { AccountForm } from "@/components/accounts/account-form";
import { accountTypeMeta } from "@/components/accounts/account-meta";
import { PageContainer } from "@/components/layout/page-container";
import { PageHeader } from "@/components/layout/page-header";
import { TransferForm } from "@/components/transfers/transfer-form";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ConfirmActionButton } from "@/components/ui/confirm-action-button";
import { EditableItem } from "@/components/ui/editable-item";
import { EmptyState } from "@/components/ui/empty-state";
import { IconBubble } from "@/components/ui/icon-bubble";
import { TransactionRow } from "@/components/ui/transaction-row";
import { fromCents } from "@/lib/core/money";
import { restoreAccountAction } from "@/lib/data/accounts/actions";
import { ReadOnlyNotice } from "@/components/ui/read-only-notice";
import { can } from "@/lib/core/permissions";
import { getCurrentUserContext } from "@/lib/data/auth/get-current-user-context";
import { accountRepository } from "@/lib/data/repositories/account-repository";
import { transferRepository } from "@/lib/data/repositories/transfer-repository";
import { withOrgContext } from "@/lib/data/with-org-context";
import { deleteTransferAction } from "@/lib/data/transfers/actions";
import { toDateInputValue } from "@/lib/format";
import { getI18n } from "@/lib/i18n/server";
import { interpolate, plural } from "@/lib/i18n/translate";

export default async function AccountsPage() {
  const context = await getCurrentUserContext();
  if (!context) redirect("/login");
  const canEditAccounts = can(context.role, "catalog:write");
  const canMove = can(context.role, "movements:write");
  const { d, f, locale } = await getI18n();
  const t = d.accounts;

  const [allAccounts, transfers] = await withOrgContext(context.organizationId, async (tx) => [
    await accountRepository.listWithBalances(tx, context.organizationId),
    await transferRepository.listByOrganization(tx, context.organizationId),
  ] as const);
  const accounts = allAccounts.filter((a) => !a.isArchived);
  const archived = allAccounts.filter((a) => a.isArchived);
  // Solo campos planos para los formularios (Client Components no aceptan Decimal).
  const accountOptions = accounts.map(({ id, name }) => ({ id, name }));
  const total = accounts.reduce((sum, a) => sum + a.balance, 0);

  return (
    <PageContainer>
      <PageHeader title={t.title} description={t.description} icon={<Wallet />} />
      {canEditAccounts ? <AccountForm /> : <ReadOnlyNotice role={context.role} permission="catalog:write" />}

      {accounts.length === 0 ? (
        <EmptyState icon={<Wallet />}>{t.empty}</EmptyState>
      ) : (
        <section className="flex flex-col gap-4" aria-labelledby="accounts-heading">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 id="accounts-heading" className="text-xl font-extrabold tracking-tight">
              {t.yours}
            </h2>
            <p className="text-sm text-muted-foreground">
              {t.totalBalance}{" "}
              <span data-testid="accounts-total" className="font-extrabold tabular-nums text-foreground">
                {f.money(fromCents(total))}
              </span>
            </p>
          </div>
          <ul className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {accounts.map((account) => {
              const meta = accountTypeMeta(account.type);
              const Icon = meta.icon;
              return (
                <li key={account.id}>
                  <Link
                    href={`/cuentas/${account.id}`}
                    className="group flex items-center gap-4 rounded-3xl p-5 neu-raised transition-shadow hover:neu-raised-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                  >
                    <IconBubble>
                      <Icon />
                    </IconBubble>
                    <div className="flex min-w-0 flex-1 flex-col">
                      <span className="truncate font-bold">{account.name}</span>
                      <span className="text-xs text-muted-foreground">{t.types[meta.key]}</span>
                      {account.credit ? (
                        <span className="text-xs text-muted-foreground">
                          {interpolate(t.debtAvailable, { debt: f.money(fromCents(account.credit.debt)) })}
                          {account.credit.available !== null
                            ? interpolate(t.available, { amount: f.money(fromCents(account.credit.available)) })
                            : ""}
                        </span>
                      ) : null}
                    </div>
                    <span
                      className="font-extrabold tabular-nums"
                      style={account.balance < 0 ? { color: "var(--color-status-critical)" } : undefined}
                    >
                      {f.money(fromCents(account.balance))}
                    </span>
                    <ChevronRight className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" aria-hidden />
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {archived.length > 0 ? (
        <section className="flex flex-col gap-4" aria-labelledby="archived-heading">
          <h2 id="archived-heading" className="text-xl font-extrabold tracking-tight">
            {t.archived}
          </h2>
          <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {archived.map((account) => (
              <li key={account.id} className="flex items-center justify-between gap-3 rounded-3xl p-4 neu-inset-sm">
                <div className="flex min-w-0 flex-col">
                  <span className="truncate font-bold text-muted-foreground">{account.name}</span>
                  <span className="text-xs text-muted-foreground">{t.types[accountTypeMeta(account.type).key]}</span>
                </div>
                {canEditAccounts ? (
                  <ConfirmActionButton action={restoreAccountAction} id={account.id}>
                    <ArchiveRestore aria-hidden /> {t.restore}
                  </ConfirmActionButton>
                ) : null}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section className="flex flex-col gap-6">
        <h2 className="text-xl font-extrabold tracking-tight">{t.transfersTitle}</h2>
        {!canMove ? (
          <ReadOnlyNotice role={context.role} permission="movements:write" />
        ) : accounts.length >= 2 ? (
          <TransferForm accounts={accountOptions} />
        ) : (
          <EmptyState icon={<ArrowRightLeft />}>{t.needTwo}</EmptyState>
        )}
        {transfers.length > 0 ? (
          <Card>
            <CardHeader>
              <div className="flex flex-col gap-0.5">
                <CardTitle>{t.transferHistory}</CardTitle>
                <CardDescription>{plural(locale, t.transferCount, transfers.length)}</CardDescription>
              </div>
            </CardHeader>
            <ul className="flex flex-col gap-1">
              {transfers.map((transfer) => (
                <EditableItem
                  key={transfer.id}
                  readOnly={!canMove}
                  id={transfer.id}
                  itemLabel={interpolate(t.transferItem, { from: transfer.fromAccount.name, to: transfer.toAccount.name })}
                  deleteAction={deleteTransferAction}
                  deleteConfirm={interpolate(t.transferDeleteConfirm, { amount: f.money(Number(transfer.amount)), from: transfer.fromAccount.name, to: transfer.toAccount.name })}
                  edit={
                    accounts.length >= 2 ? (
                      <TransferForm
                        accounts={accountOptions}
                        transfer={{
                          id: transfer.id,
                          fromAccountId: transfer.fromAccountId,
                          toAccountId: transfer.toAccountId,
                          amount: Number(transfer.amount),
                          date: toDateInputValue(transfer.date),
                        }}
                      />
                    ) : undefined
                  }
                >
                  <TransactionRow
                    icon={<ArrowRightLeft />}
                    title={
                      <>
                        {transfer.fromAccount.name} → {transfer.toAccount.name}
                      </>
                    }
                    meta={f.date(transfer.date)}
                    amount={f.money(Number(transfer.amount))}
                  />
                </EditableItem>
              ))}
            </ul>
          </Card>
        ) : null}
      </section>
    </PageContainer>
  );
}
