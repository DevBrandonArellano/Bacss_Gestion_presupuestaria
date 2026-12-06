import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Archive, ArchiveRestore, ArrowDownCircle, ArrowLeft, ArrowRightLeft, ArrowUpCircle, BookOpen } from "lucide-react";
import { AccountEditToggle } from "@/components/accounts/account-edit-toggle";
import { accountTypeMeta } from "@/components/accounts/account-meta";
import { PageContainer } from "@/components/layout/page-container";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ConfirmActionButton } from "@/components/ui/confirm-action-button";
import { EmptyState } from "@/components/ui/empty-state";
import { TransactionRow } from "@/components/ui/transaction-row";
import type { LedgerEntryKind } from "@/lib/core/account-balance";
import { fromCents } from "@/lib/core/money";
import { archiveAccountAction, restoreAccountAction } from "@/lib/data/accounts/actions";
import { can } from "@/lib/core/permissions";
import { getCurrentUserContext } from "@/lib/data/auth/get-current-user-context";
import { RecordNotFoundError } from "@/lib/data/errors";
import { accountRepository } from "@/lib/data/repositories/account-repository";
import { withOrgContext } from "@/lib/data/with-org-context";
import { formatDate, formatMoney } from "@/lib/format";

const PAGE_SIZE = 25;

const KIND_META: Record<LedgerEntryKind, { icon: React.ReactNode; color: string }> = {
  INCOME: { icon: <ArrowDownCircle />, color: "var(--color-status-good)" },
  TRANSFER_IN: { icon: <ArrowRightLeft />, color: "var(--color-status-good)" },
  EXPENSE: { icon: <ArrowUpCircle />, color: "var(--color-chart-2)" },
  TRANSFER_OUT: { icon: <ArrowRightLeft />, color: "var(--color-chart-2)" },
};

async function loadLedger(organizationId: string, accountId: string) {
  try {
    return await withOrgContext(organizationId, (tx) => accountRepository.getLedger(tx, organizationId, accountId));
  } catch (error) {
    if (error instanceof RecordNotFoundError) notFound();
    throw error;
  }
}

export default async function AccountLedgerPage(props: PageProps<"/cuentas/[id]">) {
  const context = await getCurrentUserContext();
  if (!context) redirect("/login");
  const canEdit = can(context.role, "catalog:write");

  const { id } = await props.params;
  const { pagina } = await props.searchParams;
  const ledger = await loadLedger(context.organizationId, id);
  const { account, entries } = ledger;
  const meta = accountTypeMeta(account.type);
  const Icon = meta.icon;

  const pageCount = Math.max(1, Math.ceil(entries.length / PAGE_SIZE));
  const requested = Number(Array.isArray(pagina) ? pagina[0] : pagina);
  const page = Number.isInteger(requested) && requested >= 1 ? Math.min(requested, pageCount) : 1;
  const visible = entries.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  return (
    <PageContainer>
      <Link
        href="/cuentas"
        className="flex w-fit items-center gap-1.5 text-sm font-semibold text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" aria-hidden /> Cuentas
      </Link>
      <PageHeader
        title={account.name}
        description={`${meta.label}${account.isArchived ? " · archivada" : ""}`}
        icon={<Icon />}
      />

      <section className="grid grid-cols-1 gap-5 sm:grid-cols-3" aria-label="Resumen de la cuenta">
        <div className="flex flex-col gap-1 rounded-3xl p-5 neu-raised">
          <span className="text-sm font-semibold text-muted-foreground">Saldo actual</span>
          <span
            data-testid="account-balance"
            className="text-2xl font-extrabold tabular-nums"
            style={ledger.balance < 0 ? { color: "var(--color-status-critical)" } : undefined}
          >
            {formatMoney(fromCents(ledger.balance))}
          </span>
        </div>
        {account.credit ? (
          <>
            <div className="flex flex-col gap-1 rounded-3xl p-5 neu-raised">
              <span className="text-sm font-semibold text-muted-foreground">Deuda</span>
              <span className="text-2xl font-extrabold tabular-nums">{formatMoney(fromCents(account.credit.debt))}</span>
            </div>
            <div className="flex flex-col gap-1 rounded-3xl p-5 neu-raised">
              <span className="text-sm font-semibold text-muted-foreground">Cupo disponible</span>
              <span className="text-2xl font-extrabold tabular-nums">
                {account.credit.available === null ? "Sin cupo definido" : formatMoney(fromCents(account.credit.available))}
              </span>
              {account.credit.usedPercent !== null ? (
                <span className="text-xs text-muted-foreground">{account.credit.usedPercent}% del cupo usado</span>
              ) : null}
            </div>
          </>
        ) : (
          <div className="flex flex-col gap-1 rounded-3xl p-5 neu-raised">
            <span className="text-sm font-semibold text-muted-foreground">Saldo inicial</span>
            <span className="text-2xl font-extrabold tabular-nums">{formatMoney(fromCents(ledger.openingBalance))}</span>
          </div>
        )}
      </section>

      <section className="flex flex-wrap items-start gap-3" aria-label="Acciones de la cuenta">
        {!canEdit ? null : account.isArchived ? (
          <ConfirmActionButton action={restoreAccountAction} id={account.id}>
            <ArchiveRestore aria-hidden /> Restaurar cuenta
          </ConfirmActionButton>
        ) : (
          <>
            <AccountEditToggle
              account={{
                id: account.id,
                name: account.name,
                type: account.type,
                openingBalance: Number(account.openingBalance),
                creditLimit: account.creditLimit === null ? null : Number(account.creditLimit),
                statementDay: account.statementDay,
                dueDay: account.dueDay,
              }}
            />
            <ConfirmActionButton
              action={archiveAccountAction}
              id={account.id}
              confirm={`¿Archivar "${account.name}"? Dejará de aparecer en los formularios y sus movimientos quedarán congelados. Solo se puede si su saldo es $0.00; puedes restaurarla cuando quieras.`}
              confirmLabel="Sí, archivar"
            >
              <Archive aria-hidden /> Archivar
            </ConfirmActionButton>
          </>
        )}
      </section>

      <Card>
        <CardHeader>
          <div className="flex flex-col gap-0.5">
            <CardTitle>Movimientos</CardTitle>
            <CardDescription>
              {entries.length} movimientos · saldo después de cada uno
              {pageCount > 1 ? ` · página ${page} de ${pageCount}` : ""}
            </CardDescription>
          </div>
        </CardHeader>
        {entries.length === 0 ? (
          <EmptyState icon={<BookOpen />}>Esta cuenta aún no tiene movimientos.</EmptyState>
        ) : (
          <ul className="flex flex-col gap-1">
            {visible.map((entry) => {
              const kind = KIND_META[entry.kind];
              return (
                <li key={`${entry.kind}-${entry.id}`}>
                  <TransactionRow
                    icon={kind.icon}
                    iconColor={kind.color}
                    title={entry.label}
                    meta={
                      <>
                        {formatDate(entry.date)}
                        {entry.detail ? ` · ${entry.detail}` : ""}
                      </>
                    }
                    amount={`${entry.signedAmount > 0 ? "+" : "−"}${formatMoney(fromCents(Math.abs(entry.signedAmount)))}`}
                    amountColor={entry.signedAmount > 0 ? "var(--color-status-good)" : undefined}
                    amountMeta={`saldo ${formatMoney(fromCents(entry.balanceAfter))}`}
                  />
                </li>
              );
            })}
          </ul>
        )}
        {pageCount > 1 ? (
          <nav aria-label="Paginación de movimientos" className="flex items-center justify-between gap-3 pt-2 text-sm font-semibold">
            {page > 1 ? (
              <Link href={`/cuentas/${account.id}?pagina=${page - 1}`} className="rounded-full px-4 py-2 neu-raised-sm">
                ← Más recientes
              </Link>
            ) : (
              <span />
            )}
            {page < pageCount ? (
              <Link href={`/cuentas/${account.id}?pagina=${page + 1}`} className="rounded-full px-4 py-2 neu-raised-sm">
                Más antiguos →
              </Link>
            ) : null}
          </nav>
        ) : null}
      </Card>
    </PageContainer>
  );
}
