import { redirect } from "next/navigation";
import { CreateAccountForm } from "@/components/accounts/create-account-form";
import { CreateTransferForm } from "@/components/transfers/create-transfer-form";
import { getCurrentUserContext } from "@/lib/data/auth/get-current-user-context";
import { accountRepository } from "@/lib/data/repositories/account-repository";
import { transferRepository } from "@/lib/data/repositories/transfer-repository";
import { withOrgContext } from "@/lib/data/with-org-context";

const TYPE_LABELS: Record<string, string> = {
  BANK: "Cuenta bancaria",
  CASH: "Efectivo",
  CREDIT_CARD: "Tarjeta de crédito",
  DEBIT_CARD: "Tarjeta débito",
  SAVINGS: "Cuenta de ahorro",
  INVESTMENT: "Inversión",
  OTHER: "Otro",
};

function formatMoney(amount: number): string {
  return `$${amount.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

// timeZone: "UTC" evita que un servidor en timezone negativo (America/*) muestre
// un dia antes: estas fechas son date-only, coercidas a medianoche UTC.
function formatDate(date: Date): string {
  return new Intl.DateTimeFormat("es", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "UTC" }).format(date);
}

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
    <div className="mx-auto flex max-w-2xl flex-col gap-8 p-8">
      <h1 className="text-2xl font-semibold">Cuentas</h1>
      <CreateAccountForm />
      <ul className="flex flex-col gap-2">
        {accounts.map((account) => (
          <li key={account.id} className="flex items-center justify-between rounded-lg border border-border p-3">
            <span className="font-medium">{account.name}</span>
            <span className="text-sm text-muted-foreground">{TYPE_LABELS[account.type]}</span>
          </li>
        ))}
      </ul>

      <section className="flex flex-col gap-4">
        <h2 className="text-lg font-medium">Transferencias entre cuentas</h2>
        {accounts.length >= 2 ? (
          <CreateTransferForm accounts={accounts} />
        ) : (
          <p className="text-sm text-muted-foreground">Necesitas al menos dos cuentas para registrar una transferencia.</p>
        )}
        <ul className="flex flex-col gap-2">
          {transfers.map((transfer) => (
            <li key={transfer.id} className="flex items-center justify-between rounded-lg border border-border p-3 text-sm">
              <span>
                {formatDate(transfer.date)} · {transfer.fromAccount.name} → {transfer.toAccount.name}
              </span>
              <span className="font-semibold">{formatMoney(Number(transfer.amount))}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
