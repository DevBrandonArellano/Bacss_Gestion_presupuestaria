import type { Account, AccountType, Prisma } from "@prisma/client";
import {
  buildLedger,
  computeAccountBalance,
  describeCredit,
  type CreditSummary,
  type LedgerEntryInput,
} from "@/lib/core/account-balance";
import { fromCents, toCents, type Cents } from "@/lib/core/money";
import { recordAudit } from "@/lib/data/audit";
import { BusinessRuleError, RecordNotFoundError } from "@/lib/data/errors";
import type { TransactionClient } from "@/lib/data/with-org-context";

interface AccountFields {
  name: string;
  creditLimit?: number | null;
  statementDay?: number | null;
  dueDay?: number | null;
  /** En dólares. En tarjetas de crédito, la deuda inicial va como número negativo. */
  openingBalance?: number;
}

export interface CreateAccountInput extends AccountFields {
  organizationId: string;
  actorUserId: string;
  type: AccountType;
}

export interface UpdateAccountInput extends AccountFields {
  organizationId: string;
  actorUserId: string;
  id: string;
}

export interface AccountRefInput {
  organizationId: string;
  actorUserId: string;
  id: string;
}

export interface AccountWithBalance extends Account {
  /** Saldo actual en centavos. */
  balance: Cents;
  /** Solo tarjetas de crédito. */
  credit: CreditSummary | null;
}

const toCentsOrNull = (value: Prisma.Decimal | null) => (value === null ? null : toCents(value.toString()));

function snapshot(account: Account) {
  return {
    name: account.name,
    type: account.type,
    openingBalance: Number(account.openingBalance),
    creditLimit: account.creditLimit === null ? null : Number(account.creditLimit),
    statementDay: account.statementDay,
    dueDay: account.dueDay,
    isArchived: account.isArchived,
  };
}

function withBalance(account: Account, balance: Cents): AccountWithBalance {
  return {
    ...account,
    balance,
    credit:
      account.type === "CREDIT_CARD" ? describeCredit({ balance, creditLimit: toCentsOrNull(account.creditLimit) }) : null,
  };
}

async function findOwned(tx: TransactionClient, organizationId: string, id: string) {
  const account = await tx.account.findFirst({ where: { id, organizationId } });
  if (!account) throw new RecordNotFoundError("la cuenta");
  return account;
}

/** Suma por cuenta (en centavos) de un `groupBy`. */
function sumMap<K extends string>(rows: ({ _sum: { amount: Prisma.Decimal | null } } & Record<K, string>)[], key: K) {
  return new Map(rows.map((row) => [row[key], row._sum.amount ? toCents(row._sum.amount.toString()) : 0]));
}

/**
 * Calculadora de saldos para varias cuentas con 4 consultas agregadas, sin
 * importar cuántas sean. Secuenciales: en una transacción comparten conexión.
 */
async function totalsByAccount(tx: TransactionClient, organizationId: string, accountIds: string[]) {
  const incomes = await tx.income.groupBy({
    by: ["accountId"],
    where: { organizationId, accountId: { in: accountIds } },
    _sum: { amount: true },
  });
  const expenses = await tx.expense.groupBy({
    by: ["accountId"],
    where: { organizationId, accountId: { in: accountIds } },
    _sum: { amount: true },
  });
  const sent = await tx.transfer.groupBy({
    by: ["fromAccountId"],
    where: { organizationId, fromAccountId: { in: accountIds } },
    _sum: { amount: true },
  });
  const received = await tx.transfer.groupBy({
    by: ["toAccountId"],
    where: { organizationId, toAccountId: { in: accountIds } },
    _sum: { amount: true },
  });
  const incomeBy = sumMap(incomes, "accountId");
  const expenseBy = sumMap(expenses, "accountId");
  const sentBy = sumMap(sent, "fromAccountId");
  const receivedBy = sumMap(received, "toAccountId");
  return (account: Account): Cents =>
    computeAccountBalance({
      openingBalance: toCents(account.openingBalance.toString()),
      incomes: incomeBy.get(account.id) ?? 0,
      expenses: expenseBy.get(account.id) ?? 0,
      transfersOut: sentBy.get(account.id) ?? 0,
      transfersIn: receivedBy.get(account.id) ?? 0,
    });
}

async function balanceOf(tx: TransactionClient, account: Account): Promise<Cents> {
  const balance = await totalsByAccount(tx, account.organizationId, [account.id]);
  return balance(account);
}

function fieldsData(input: AccountFields) {
  return {
    name: input.name,
    creditLimit: input.creditLimit ?? null,
    statementDay: input.statementDay ?? null,
    dueDay: input.dueDay ?? null,
    openingBalance: fromCents(toCents(input.openingBalance ?? 0)),
  };
}

export const accountRepository = {
  /** Cuenta de la organización o `RecordNotFoundError`. */
  get: findOwned,

  /**
   * Cuentas activas para los selectores de formularios. Solo campos planos: se
   * pasan a Client Components, que no aceptan `Decimal`.
   */
  async listOptions(tx: TransactionClient, organizationId: string) {
    return tx.account.findMany({
      where: { organizationId, isArchived: false },
      orderBy: { name: "asc" },
      select: { id: true, name: true },
    });
  },

  /** Todas las cuentas (activas primero) con su saldo actual. */
  async listWithBalances(tx: TransactionClient, organizationId: string): Promise<AccountWithBalance[]> {
    const accounts = await tx.account.findMany({
      where: { organizationId },
      orderBy: [{ isArchived: "asc" }, { name: "asc" }],
    });
    if (accounts.length === 0) return [];
    const balance = await totalsByAccount(
      tx,
      organizationId,
      accounts.map((a) => a.id),
    );
    return accounts.map((account) => withBalance(account, balance(account)));
  },

  /**
   * Libro mayor completo de una cuenta. Se calcula en memoria: el saldo corrido
   * necesita todos los movimientos anteriores, y una cuenta personal tiene a lo
   * sumo miles. La página pagina sobre el resultado.
   */
  async getLedger(tx: TransactionClient, organizationId: string, accountId: string) {
    const account = await findOwned(tx, organizationId, accountId);
    const incomes = await tx.income.findMany({ where: { organizationId, accountId }, include: { category: true } });
    const expenses = await tx.expense.findMany({ where: { organizationId, accountId }, include: { category: true } });
    const sent = await tx.transfer.findMany({
      where: { organizationId, fromAccountId: accountId },
      include: { toAccount: true },
    });
    const received = await tx.transfer.findMany({
      where: { organizationId, toAccountId: accountId },
      include: { fromAccount: true },
    });

    const entries: LedgerEntryInput[] = [
      ...incomes.map((i) => ({
        id: i.id,
        kind: "INCOME" as const,
        date: i.date,
        createdAt: i.createdAt,
        amount: toCents(i.amount.toString()),
        label: i.description,
        detail: i.category.name,
      })),
      ...expenses.map((e) => ({
        id: e.id,
        kind: "EXPENSE" as const,
        date: e.date,
        createdAt: e.createdAt,
        amount: toCents(e.amount.toString()),
        label: e.description,
        detail: e.category.name,
      })),
      ...sent.map((t) => ({
        id: t.id,
        kind: "TRANSFER_OUT" as const,
        date: t.date,
        createdAt: t.createdAt,
        amount: toCents(t.amount.toString()),
        label: `Transferencia a ${t.toAccount.name}`,
        detail: t.notes ?? undefined,
      })),
      ...received.map((t) => ({
        id: t.id,
        kind: "TRANSFER_IN" as const,
        date: t.date,
        createdAt: t.createdAt,
        amount: toCents(t.amount.toString()),
        label: `Transferencia desde ${t.fromAccount.name}`,
        detail: t.notes ?? undefined,
      })),
    ];

    const openingBalance = toCents(account.openingBalance.toString());
    const ledger = buildLedger(openingBalance, entries);
    const balance = ledger[0]?.balanceAfter ?? openingBalance;
    return { account: withBalance(account, balance), balance, openingBalance, entries: ledger };
  },

  async create(tx: TransactionClient, input: CreateAccountInput) {
    const account = await tx.account.create({
      data: { organizationId: input.organizationId, type: input.type, ...fieldsData(input) },
    });
    await recordAudit(tx, {
      organizationId: input.organizationId,
      actorUserId: input.actorUserId,
      action: "ACCOUNT_CREATED",
      entityType: "Account",
      entityId: account.id,
      after: snapshot(account),
    });
    return account;
  },

  async update(tx: TransactionClient, input: UpdateAccountInput) {
    const before = await findOwned(tx, input.organizationId, input.id);
    const account = await tx.account.update({ where: { id: before.id }, data: fieldsData(input) });
    await recordAudit(tx, {
      organizationId: input.organizationId,
      actorUserId: input.actorUserId,
      action: "ACCOUNT_UPDATED",
      entityType: "Account",
      entityId: account.id,
      before: snapshot(before),
      after: snapshot(account),
    });
    return account;
  },

  async archive(tx: TransactionClient, input: AccountRefInput) {
    const before = await findOwned(tx, input.organizationId, input.id);
    if (before.isArchived) return before;
    const balance = await balanceOf(tx, before);
    if (balance !== 0) {
      throw new BusinessRuleError(
        `No se puede archivar "${before.name}": su saldo es $${fromCents(balance).toFixed(2)}. Transfiere el saldo a otra cuenta hasta dejarla en $0.00.`,
      );
    }
    const account = await tx.account.update({ where: { id: before.id }, data: { isArchived: true } });
    await recordAudit(tx, {
      organizationId: input.organizationId,
      actorUserId: input.actorUserId,
      action: "ACCOUNT_ARCHIVED",
      entityType: "Account",
      entityId: account.id,
      before: snapshot(before),
      after: snapshot(account),
    });
    return account;
  },

  async restore(tx: TransactionClient, input: AccountRefInput) {
    const before = await findOwned(tx, input.organizationId, input.id);
    if (!before.isArchived) return before;
    const account = await tx.account.update({ where: { id: before.id }, data: { isArchived: false } });
    await recordAudit(tx, {
      organizationId: input.organizationId,
      actorUserId: input.actorUserId,
      action: "ACCOUNT_RESTORED",
      entityType: "Account",
      entityId: account.id,
      before: snapshot(before),
      after: snapshot(account),
    });
    return account;
  },
};
