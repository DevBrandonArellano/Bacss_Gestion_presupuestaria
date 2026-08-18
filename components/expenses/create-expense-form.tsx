"use client";

import { useActionState, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createExpenseAction, type ActionState } from "@/lib/data/expenses/actions";

interface CategoryOption {
  id: string;
  name: string;
  subcategories: { id: string; name: string }[];
}

interface AccountOption {
  id: string;
  name: string;
}

interface CreateExpenseFormProps {
  categories: CategoryOption[];
  accounts: AccountOption[];
}

const EXPENSE_TYPES = [
  { value: "VARIABLE", label: "Variable" },
  { value: "FIXED", label: "Fijo" },
  { value: "RECURRING", label: "Recurrente" },
  { value: "EXTRAORDINARY", label: "Extraordinario" },
];

const initialState: ActionState = {};

const selectClassName =
  "h-8 rounded-lg border border-input bg-transparent px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50";

export function CreateExpenseForm({ categories, accounts }: CreateExpenseFormProps) {
  const [state, formAction, isPending] = useActionState(createExpenseAction, initialState);
  const [categoryId, setCategoryId] = useState(categories[0]?.id ?? "");
  const subcategories = categories.find((c) => c.id === categoryId)?.subcategories ?? [];

  return (
    <form action={formAction} className="grid grid-cols-2 gap-3 rounded-lg border border-border p-4">
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="description">Descripción</Label>
        <Input id="description" name="description" required />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="amount">Monto</Label>
        <Input id="amount" name="amount" type="number" step="0.01" min="0" required />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="date">Fecha</Label>
        <Input id="date" name="date" type="date" required />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="accountId">Cuenta</Label>
        <select id="accountId" name="accountId" className={selectClassName} required>
          {accounts.map((account) => (
            <option key={account.id} value={account.id}>
              {account.name}
            </option>
          ))}
        </select>
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="categoryId">Categoría</Label>
        <select
          id="categoryId"
          name="categoryId"
          className={selectClassName}
          value={categoryId}
          onChange={(event) => setCategoryId(event.target.value)}
        >
          {categories.map((category) => (
            <option key={category.id} value={category.id}>
              {category.name}
            </option>
          ))}
        </select>
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="subcategoryId">Subcategoría (opcional)</Label>
        <select id="subcategoryId" name="subcategoryId" className={selectClassName} disabled={subcategories.length === 0}>
          <option value="">—</option>
          {subcategories.map((sub) => (
            <option key={sub.id} value={sub.id}>
              {sub.name}
            </option>
          ))}
        </select>
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="expenseType">Tipo</Label>
        <select id="expenseType" name="expenseType" className={selectClassName}>
          {EXPENSE_TYPES.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </div>

      {state.error ? <p className="col-span-2 text-sm text-destructive">{state.error}</p> : null}
      <Button type="submit" disabled={isPending} className="col-span-2 w-fit">
        {isPending ? "Registrando..." : "Registrar gasto"}
      </Button>
    </form>
  );
}
