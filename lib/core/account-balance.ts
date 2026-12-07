import type { Cents } from "@/lib/core/money";

/**
 * Saldos de cuentas en centavos enteros.
 *
 * Convención: el saldo es lo que la cuenta "tiene". En una tarjeta de crédito
 * un saldo negativo es deuda (gastar con la tarjeta la baja; pagarla con una
 * transferencia entrante la sube).
 */

export interface AccountTotals {
  openingBalance: Cents;
  incomes: Cents;
  expenses: Cents;
  transfersOut: Cents;
  transfersIn: Cents;
}

export function computeAccountBalance(totals: AccountTotals): Cents {
  return totals.openingBalance + totals.incomes - totals.expenses - totals.transfersOut + totals.transfersIn;
}

export interface CreditSummary {
  /** Deuda actual (≥ 0). */
  debt: Cents;
  /** Cupo disponible = límite − deuda (+ saldo a favor). `null` sin límite. */
  available: Cents | null;
  /** Porcentaje del límite usado (entero). `null` sin límite. */
  usedPercent: number | null;
}

export function describeCredit({ balance, creditLimit }: { balance: Cents; creditLimit: Cents | null }): CreditSummary {
  const debt = Math.max(0, -balance);
  if (creditLimit === null || creditLimit <= 0) return { debt, available: null, usedPercent: null };
  return {
    debt,
    available: creditLimit + balance,
    usedPercent: Math.round((debt / creditLimit) * 100),
  };
}

export type LedgerEntryKind = "INCOME" | "EXPENSE" | "TRANSFER_IN" | "TRANSFER_OUT";

export interface LedgerEntryInput {
  id: string;
  kind: LedgerEntryKind;
  date: Date;
  createdAt: Date;
  /** Monto positivo; el signo lo da `kind`. */
  amount: Cents;
  /** Descripción del movimiento; en transferencias, el nombre de la otra cuenta. */
  label: string;
  detail?: string;
}

export interface LedgerEntry extends LedgerEntryInput {
  signedAmount: Cents;
  /** Saldo de la cuenta inmediatamente después de este movimiento. */
  balanceAfter: Cents;
}

const INFLOW: Record<LedgerEntryKind, boolean> = {
  INCOME: true,
  TRANSFER_IN: true,
  EXPENSE: false,
  TRANSFER_OUT: false,
};

function chronological(a: LedgerEntryInput, b: LedgerEntryInput): number {
  return (
    a.date.getTime() - b.date.getTime() || a.createdAt.getTime() - b.createdAt.getTime() || a.id.localeCompare(b.id)
  );
}

/** Libro mayor: movimientos del más reciente al más antiguo, con saldo corrido. */
export function buildLedger(openingBalance: Cents, entries: LedgerEntryInput[]): LedgerEntry[] {
  let balance = openingBalance;
  const ascending = [...entries].sort(chronological).map((entry) => {
    const signedAmount = INFLOW[entry.kind] ? entry.amount : -entry.amount;
    balance += signedAmount;
    return { ...entry, signedAmount, balanceAfter: balance };
  });
  return ascending.reverse();
}
