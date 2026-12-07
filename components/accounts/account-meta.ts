import { Banknote, CreditCard, Landmark, LineChart, PiggyBank, Wallet, type LucideIcon } from "lucide-react";

export const ACCOUNT_TYPES = ["BANK", "CASH", "CREDIT_CARD", "DEBIT_CARD", "SAVINGS", "INVESTMENT", "OTHER"] as const;
export type AccountTypeKey = (typeof ACCOUNT_TYPES)[number];

const ICONS: Record<AccountTypeKey, LucideIcon> = {
  BANK: Landmark,
  CASH: Banknote,
  CREDIT_CARD: CreditCard,
  DEBIT_CARD: CreditCard,
  SAVINGS: PiggyBank,
  INVESTMENT: LineChart,
  OTHER: Wallet,
};

/** Tipo conocido (o OTHER) e ícono; el nombre se toma de `d.accounts.types[key]`. */
export function accountTypeMeta(type: string): { key: AccountTypeKey; icon: LucideIcon } {
  const key = (ACCOUNT_TYPES as readonly string[]).includes(type) ? (type as AccountTypeKey) : "OTHER";
  return { key, icon: ICONS[key] };
}
