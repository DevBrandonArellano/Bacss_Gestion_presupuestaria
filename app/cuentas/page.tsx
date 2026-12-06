import { redirect } from "next/navigation";
import {
  ArrowRightLeft,
  Banknote,
  CreditCard,
  Landmark,
  LineChart,
  PiggyBank,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { CreateAccountForm } from "@/components/accounts/create-account-form";
import { PageContainer } from "@/components/layout/page-container";
import { PageHeader } from "@/components/layout/page-header";
import { TransferForm } from "@/components/transfers/transfer-form";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EditableItem } from "@/components/ui/editable-item";
import { EmptyState } from "@/components/ui/empty-state";
import { IconBubble } from "@/components/ui/icon-bubble";
import { TransactionRow } from "@/components/ui/transaction-row";
import { getCurrentUserContext } from "@/lib/data/auth/get-current-user-context";
import { accountRepository } from "@/lib/data/repositories/account-repository";
import { transferRepository } from "@/lib/data/repositories/transfer-repository";
import { withOrgContext } from "@/lib/data/with-org-context";
import { deleteTransferAction } from "@/lib/data/transfers/actions";
import { formatDate, formatMoney, toDateInputValue } from "@/lib/format";

const TYPE_META: Record<string, { label: string; icon: LucideIcon }> = {
  BANK: { label: "Cuenta bancaria", icon: Landmark },
  CASH: { label: "Efectivo", icon: Banknote },
  CREDIT_CARD: { label: "Tarjeta de crédito", icon: CreditCard },
  DEBIT_CARD: { label: "Tarjeta débito", icon: CreditCard },
  SAVINGS: { label: "Cuenta de ahorro", icon: PiggyBank },
  INVESTMENT: { label: "Inversión", icon: LineChart },
  OTHER: { label: "Otro", icon: Wallet },
};

export default async function AccountsPage() {
  const context = await getCurrentUserContext();
  if (!context) redirect("/login");

  const [accounts, transfers] = await withOrgContext(context.organizationId, (tx) =>
    Promise.all([
      accountRepository.listByOrganization(tx, context.organizationId),
      transferRepository.listByOrganization(tx, context.organizationId),
    ]),
  );

  return (
    <PageContainer>
      <PageHeader title="Cuentas" description="Dónde vive tu dinero y cómo se mueve entre cuentas." icon={<Wallet />} />
      <CreateAccountForm />

      {accounts.length === 0 ? (
        <EmptyState icon={<Wallet />}>Aún no tienes cuentas. Agrega la primera arriba.</EmptyState>
      ) : (
        <ul className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {accounts.map((account) => {
            const meta = TYPE_META[account.type] ?? TYPE_META.OTHER;
            const Icon = meta.icon;
            return (
              <li key={account.id} className="flex items-center gap-4 rounded-3xl p-5 neu-raised">
                <IconBubble>
                  <Icon />
                </IconBubble>
                <div className="flex min-w-0 flex-col">
                  <span className="truncate font-bold">{account.name}</span>
                  <span className="text-xs text-muted-foreground">{meta.label}</span>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <section className="flex flex-col gap-6">
        <h2 className="text-xl font-extrabold tracking-tight">Transferencias entre cuentas</h2>
        {accounts.length >= 2 ? (
          <TransferForm accounts={accounts} />
        ) : (
          <EmptyState icon={<ArrowRightLeft />}>Necesitas al menos dos cuentas para registrar una transferencia.</EmptyState>
        )}
        {transfers.length > 0 ? (
          <Card>
            <CardHeader>
              <div className="flex flex-col gap-0.5">
                <CardTitle>Historial de transferencias</CardTitle>
                <CardDescription>{transfers.length} movimientos</CardDescription>
              </div>
            </CardHeader>
            <ul className="flex flex-col gap-1">
              {transfers.map((transfer) => (
                <EditableItem
                  key={transfer.id}
                  id={transfer.id}
                  itemLabel={`transferencia ${transfer.fromAccount.name} → ${transfer.toAccount.name}`}
                  deleteAction={deleteTransferAction}
                  deleteConfirm={`¿Eliminar la transferencia de ${formatMoney(Number(transfer.amount))} (${transfer.fromAccount.name} → ${transfer.toAccount.name})?`}
                  edit={
                    accounts.length >= 2 ? (
                      <TransferForm
                        accounts={accounts}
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
                    meta={formatDate(transfer.date)}
                    amount={formatMoney(Number(transfer.amount))}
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
