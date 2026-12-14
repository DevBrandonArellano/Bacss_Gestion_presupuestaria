"use client";

import { useActionState, useState } from "react";
import { Repeat } from "lucide-react";
import { FREQUENCIES } from "@/components/recurring/recurring-meta";
import { Button } from "@/components/ui/button";
import { FormHeading } from "@/components/ui/form-heading";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { createRecurringRuleAction, type ActionState } from "@/lib/data/recurring/actions";
import { useI18n } from "@/components/i18n/i18n-provider";

interface Option {
  id: string;
  name: string;
}

interface CategoryOption extends Option {
  subcategories: Option[];
}

interface RecurringFormProps {
  accounts: Option[];
  expenseCategories: CategoryOption[];
  incomeCategories: Option[];
  /** yyyy-mm-dd calculado en el servidor. */
  today: string;
}

const initialState: ActionState = {};

export function RecurringForm({ accounts, expenseCategories, incomeCategories, today }: RecurringFormProps) {
  const [state, formAction, isPending] = useActionState(createRecurringRuleAction, initialState);
  const [type, setType] = useState<"EXPENSE" | "INCOME">("EXPENSE");
  const categories = type === "EXPENSE" ? expenseCategories : incomeCategories;
  const [categoryId, setCategoryId] = useState(expenseCategories[0]?.id ?? "");
  const subcategories = type === "EXPENSE" ? (expenseCategories.find((c) => c.id === categoryId)?.subcategories ?? []) : [];
  const [defaultDate] = useState(today);
  const { d } = useI18n();
  const t = d.recurring.form;

  function changeType(next: "EXPENSE" | "INCOME") {
    setType(next);
    setCategoryId((next === "EXPENSE" ? expenseCategories : incomeCategories)[0]?.id ?? "");
  }

  return (
    <form action={formAction} className="grid grid-cols-1 gap-4 rounded-3xl p-5 neu-raised sm:grid-cols-2 sm:p-6 lg:grid-cols-3">
      <FormHeading
        icon={<Repeat />}
        title={t.title}
        description={t.description}
        className="lg:col-span-3"
      />
      <div className="flex flex-col gap-2">
        <Label htmlFor="type">{t.type}</Label>
        <NativeSelect id="type" name="type" value={type} onChange={(event) => changeType(event.target.value as "EXPENSE" | "INCOME")}>
          <option value="EXPENSE">{t.expense}</option>
          <option value="INCOME">{t.income}</option>
        </NativeSelect>
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="description">{t.descriptionLabel}</Label>
        <Input id="description" name="description" placeholder={t.descriptionPlaceholder} maxLength={200} required />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="amount">{t.amount}</Label>
        <Input id="amount" name="amount" type="number" step="0.01" min="0.01" required />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="accountId">{t.account}</Label>
        <NativeSelect id="accountId" name="accountId" required>
          {accounts.map((account) => (
            <option key={account.id} value={account.id}>
              {account.name}
            </option>
          ))}
        </NativeSelect>
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="categoryId">{t.category}</Label>
        <NativeSelect id="categoryId" name="categoryId" value={categoryId} onChange={(event) => setCategoryId(event.target.value)} required>
          {categories.map((category) => (
            <option key={category.id} value={category.id}>
              {category.name}
            </option>
          ))}
        </NativeSelect>
      </div>
      {type === "EXPENSE" ? (
        <div className="flex flex-col gap-2">
          <Label htmlFor="subcategoryId">{t.subcategory}</Label>
          <NativeSelect id="subcategoryId" name="subcategoryId" disabled={subcategories.length === 0} key={categoryId}>
            <option value="">{t.noSubcategory}</option>
            {subcategories.map((sub) => (
              <option key={sub.id} value={sub.id}>
                {sub.name}
              </option>
            ))}
          </NativeSelect>
        </div>
      ) : null}
      <div className="flex flex-col gap-2">
        <Label htmlFor="frequency">{t.frequency}</Label>
        <NativeSelect id="frequency" name="frequency" defaultValue="MONTHLY">
          {FREQUENCIES.map((value) => (
            <option key={value} value={value}>
              {d.recurring.frequencies[value]}
            </option>
          ))}
        </NativeSelect>
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="startDate">{t.startDate}</Label>
        <Input id="startDate" name="startDate" type="date" defaultValue={defaultDate} required />
      </div>
      <label className="flex items-center gap-3 self-end rounded-2xl p-3 text-sm neu-inset-sm">
        <input type="checkbox" name="autoConfirm" className="size-5 accent-primary" />
        <span>
          <span className="block font-bold">{t.autoConfirm}</span>
          <span className="block text-xs text-muted-foreground">{t.autoConfirmHint}</span>
        </span>
      </label>
      {state.error ? <p className="text-sm text-destructive sm:col-span-2 lg:col-span-3">{state.error}</p> : null}
      <Button type="submit" disabled={isPending || accounts.length === 0} className="w-fit sm:col-span-2 lg:col-span-3" size="lg">
        {isPending ? t.creating : t.submit}
      </Button>
    </form>
  );
}
