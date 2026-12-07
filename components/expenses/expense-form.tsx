"use client";

import { useActionState, useEffect, useId, useState } from "react";
import { ArrowUpCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useEditableItem } from "@/components/ui/editable-item";
import { FormHeading } from "@/components/ui/form-heading";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { createExpenseAction, updateExpenseAction, type ActionState } from "@/lib/data/expenses/actions";
import { useI18n } from "@/components/i18n/i18n-provider";

interface CategoryOption {
  id: string;
  name: string;
  subcategories: { id: string; name: string }[];
}

interface AccountOption {
  id: string;
  name: string;
}

export interface ExpenseFormValues {
  id: string;
  description: string;
  amount: number;
  /** yyyy-mm-dd */
  date: string;
  accountId: string;
  categoryId: string;
  subcategoryId: string | null;
  expenseType: string;
}

interface ExpenseFormProps {
  categories: CategoryOption[];
  accounts: AccountOption[];
  /** Si viene, el formulario edita ese gasto; si no, crea uno nuevo. */
  expense?: ExpenseFormValues;
}

const EXPENSE_TYPES = ["VARIABLE", "FIXED", "RECURRING", "EXTRAORDINARY"] as const;

const initialState: ActionState = {};

export function ExpenseForm({ categories, accounts, expense }: ExpenseFormProps) {
  // Valores congelados al montar: la revalidación tras guardar no debe cambiar los defaultValue.
  const [initial] = useState(expense);
  const isEdit = Boolean(expense);
  const [state, formAction, isPending] = useActionState(isEdit ? updateExpenseAction : createExpenseAction, initialState);
  const [categoryId, setCategoryId] = useState(initial?.categoryId ?? categories[0]?.id ?? "");
  const subcategories = categories.find((c) => c.id === categoryId)?.subcategories ?? [];
  const { close } = useEditableItem();
  const { d } = useI18n();
  const t = d.movements;
  const uid = useId();
  const fid = (name: string) => (isEdit ? `${name}-${uid}` : name);

  useEffect(() => {
    if (isEdit && state.success) close();
  }, [isEdit, state, close]);

  return (
    <form
      action={formAction}
      className={
        isEdit
          ? "grid grid-cols-1 gap-4 sm:grid-cols-2"
          : "grid grid-cols-1 gap-4 rounded-3xl p-5 neu-raised sm:grid-cols-2 sm:p-6"
      }
    >
      {isEdit ? (
        <input type="hidden" name="id" value={initial!.id} />
      ) : (
        <FormHeading
          icon={<ArrowUpCircle />}
          title={t.expenses.formTitle}
          description={t.expenses.formDescription}
        />
      )}
      <div className="flex flex-col gap-2">
        <Label htmlFor={fid("description")}>{t.fields.description}</Label>
        <Input id={fid("description")} name="description" defaultValue={initial?.description} required />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor={fid("amount")}>{t.fields.amount}</Label>
        <Input
          id={fid("amount")}
          name="amount"
          type="number"
          step="0.01"
          min="0"
          defaultValue={initial?.amount}
          required
        />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor={fid("date")}>{t.fields.date}</Label>
        <Input id={fid("date")} name="date" type="date" defaultValue={initial?.date} required />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor={fid("accountId")}>{t.fields.account}</Label>
        <NativeSelect id={fid("accountId")} name="accountId" defaultValue={initial?.accountId} required>
          {accounts.map((account) => (
            <option key={account.id} value={account.id}>
              {account.name}
            </option>
          ))}
        </NativeSelect>
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor={fid("categoryId")}>{t.fields.category}</Label>
        <NativeSelect
          id={fid("categoryId")}
          name="categoryId"
          value={categoryId}
          onChange={(event) => setCategoryId(event.target.value)}
        >
          {categories.map((category) => (
            <option key={category.id} value={category.id}>
              {category.name}
            </option>
          ))}
        </NativeSelect>
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor={fid("subcategoryId")}>{t.fields.subcategory}</Label>
        <NativeSelect
          // key: al cambiar de categoría la subcategoría previa deja de ser válida.
          key={categoryId}
          id={fid("subcategoryId")}
          name="subcategoryId"
          defaultValue={initial?.categoryId === categoryId ? (initial?.subcategoryId ?? "") : ""}
          disabled={subcategories.length === 0}
        >
          <option value="">—</option>
          {subcategories.map((sub) => (
            <option key={sub.id} value={sub.id}>
              {sub.name}
            </option>
          ))}
        </NativeSelect>
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor={fid("expenseType")}>{t.fields.type}</Label>
        <NativeSelect id={fid("expenseType")} name="expenseType" defaultValue={initial?.expenseType ?? "VARIABLE"}>
          {EXPENSE_TYPES.map((value) => (
            <option key={value} value={value}>
              {t.expenseTypes[value]}
            </option>
          ))}
        </NativeSelect>
      </div>

      {state.error ? <p className="text-sm text-destructive sm:col-span-2">{state.error}</p> : null}
      <Button type="submit" disabled={isPending} className="w-fit sm:col-span-2" size="lg">
        {isEdit ? (isPending ? d.common.saving : d.common.saveChanges) : isPending ? t.registering : t.expenses.submit}
      </Button>
    </form>
  );
}
