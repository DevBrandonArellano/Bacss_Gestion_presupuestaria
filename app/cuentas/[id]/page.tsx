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
import { getI18n } from "@/lib/i18n/server";
import { interpolate, plural } from "@/lib/i18n/translate";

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
  const { d, f, locale } = await getI18n();
  const t = d.accounts.ledger;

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
        <ArrowLeft className="size-4" aria-hidden /> {d.accounts.title}
      </Link>
      <PageHeader
        title={account.name}
        description={`${d.accounts.types[meta.key]}${account.isArchived ? t.archivedSuffix : ""}`}
        icon={<Icon />}
      />

      <section className="grid grid-cols-1 gap-5 sm:grid-cols-3" aria-label={t.summary}>
        <div className="flex flex-col gap-1 rounded-3xl p-5 neu-raised">
          <span className="text-sm font-semibold text-muted-foreground">{t.balance}</span>
          <span
            data-testid="account-balance"
            className="text-2xl font-extrabold tabular-nums"
            style={ledger.balance < 0 ? { color: "var(--color-status-critical)" } : undefined}
          >
            {f.money(fromCents(ledger.balance))}
          </span>
        </div>
        {account.credit ? (
          <>
            <div className="flex flex-col gap-1 rounded-3xl p-5 neu-raised">
              <span className="text-sm font-semibold text-muted-foreground">{t.debt}</span>
              <span className="text-2xl font-extrabold tabular-nums">{f.money(fromCents(account.credit.debt))}</span>
            </div>
            <div className="flex flex-col gap-1 rounded-3xl p-5 neu-raised">
              <span className="text-sm font-semibold text-muted-foreground">{t.available}</span>
              <span className="text-2xl font-extrabold tabular-nums">
                {account.credit.available === null ? t.noLimit : f.money(fromCents(account.credit.available))}
              </span>
              {account.credit.usedPercent !== null ? (
                <span className="text-xs text-muted-foreground">{interpolate(t.used, { percent: account.credit.usedPercent })}</span>
              ) : null}
            </div>
          </>
        ) : (
          <div className="flex flex-col gap-1 rounded-3xl p-5 neu-raised">
            <span className="text-sm font-semibold text-muted-foreground">{t.opening}</span>
            <span className="text-2xl font-extrabold tabular-nums">{f.money(fromCents(ledger.openingBalance))}</span>
          </div>
        )}
      </section>

      <section className="flex flex-wrap items-start gap-3" aria-label={t.actions}>
        {!canEdit ? null : account.isArchived ? (
          <ConfirmActionButton action={restoreAccountAction} id={account.id}>
            <ArchiveRestore aria-hidden /> {t.restore}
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
              confirm={interpolate(t.archiveConfirm, { name: account.name, zero: f.money(0) })}
              confirmLabel={t.archiveYes}
            >
              <Archive aria-hidden /> {t.archive}
            </ConfirmActionButton>
          </>
        )}
      </section>

      <Card>
        <CardHeader>
          <div className="flex flex-col gap-0.5">
            <CardTitle>{t.movements}</CardTitle>
            <CardDescription>
              {interpolate(t.movementsSummary, { count: plural(locale, t.movementsCount, entries.length) })}
              {pageCount > 1 ? interpolate(t.page, { page, pages: pageCount }) : ""}
            </CardDescription>
          </div>
        </CardHeader>
        {entries.length === 0 ? (
          <EmptyState icon={<BookOpen />}>{t.empty}</EmptyState>
        ) : (
          <ul className="flex flex-col gap-1">
            {visible.map((entry) => {
              const kind = KIND_META[entry.kind];
              return (
                <li key={`${entry.kind}-${entry.id}`}>
                  <TransactionRow
                    icon={kind.icon}
                    iconColor={kind.color}
                    title={
                      entry.kind === "TRANSFER_OUT"
                        ? interpolate(t.transferTo, { name: entry.label })
                        : entry.kind === "TRANSFER_IN"
                          ? interpolate(t.transferFrom, { name: entry.label })
                          : entry.label
                    }
                    meta={
                      <>
                        {f.date(entry.date)}
                        {entry.detail ? ` · ${entry.detail}` : ""}
                      </>
                    }
                    amount={`${entry.signedAmount > 0 ? "+" : "−"}${f.money(fromCents(Math.abs(entry.signedAmount)))}`}
                    amountColor={entry.signedAmount > 0 ? "var(--color-status-good)" : undefined}
                    amountMeta={interpolate(t.balanceAfter, { amount: f.money(fromCents(entry.balanceAfter)) })}
                  />
                </li>
              );
            })}
          </ul>
        )}
        {pageCount > 1 ? (
          <nav aria-label={t.pagination} className="flex items-center justify-between gap-3 pt-2 text-sm font-semibold">
            {page > 1 ? (
              <Link href={`/cuentas/${account.id}?pagina=${page - 1}`} className="rounded-full px-4 py-2 neu-raised-sm">
                {t.newer}
              </Link>
            ) : (
              <span />
            )}
            {page < pageCount ? (
              <Link href={`/cuentas/${account.id}?pagina=${page + 1}`} className="rounded-full px-4 py-2 neu-raised-sm">
                {t.older}
              </Link>
            ) : null}
          </nav>
        ) : null}
      </Card>
    </PageContainer>
  );
}
