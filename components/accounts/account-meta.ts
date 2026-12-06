import { Banknote, CreditCard, Landmark, LineChart, PiggyBank, Wallet, type LucideIcon } from "lucide-react";

export const ACCOUNT_TYPE_META: Record<string, { label: string; icon: LucideIcon }> = {
  BANK: { label: "Cuenta bancaria", icon: Landmark },
  CASH: { label: "Efectivo", icon: Banknote },
  CREDIT_CARD: { label: "Tarjeta de crédito", icon: CreditCard },
  DEBIT_CARD: { label: "Tarjeta débito", icon: CreditCard },
  SAVINGS: { label: "Cuenta de ahorro", icon: PiggyBank },
  INVESTMENT: { label: "Inversión", icon: LineChart },
  OTHER: { label: "Otro", icon: Wallet },
};

export function accountTypeMeta(type: string) {
  return ACCOUNT_TYPE_META[type] ?? ACCOUNT_TYPE_META.OTHER;
}
