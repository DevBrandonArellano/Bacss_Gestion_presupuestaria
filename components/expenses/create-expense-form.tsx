"use client";

import { useActionState, useState } from "react";
import { ArrowUpCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { FormHeading } from "@/components/ui/form-heading";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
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

export function CreateExpenseForm({ categories, accounts }: CreateExpenseFormProps) {
  const [state, formAction, isPending] = useActionState(createExpenseAction, initialState);
  const [categoryId, setCategoryId] = useState(categories[0]?.id ?? "");
  const subcategories = categories.find((c) => c.id === categoryId)?.subcategories ?? [];

  return (
    <form action={formAction} className="grid grid-cols-1 gap-4 sm:grid-cols-2 rounded-3xl p-5 neu-raised sm:p-6">
      <FormHeading icon={<ArrowUpCircle />} title="Nuevo gasto" description="Se descuenta de la categoría y la cuenta elegidas." />
      <div className="flex flex-col gap-2">
        <Label htmlFor="description">Descripción</Label>
        <Input id="description" name="description" required />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="amount">Monto</Label>
        <Input id="amount" name="amount" type="number" step="0.01" min="0" required />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="date">Fecha</Label>
        <Input id="date" name="date" type="date" required />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="accountId">Cuenta</Label>
        <NativeSelect id="accountId" name="accountId" required>
          {accounts.map((account) => (
            <option key={account.id} value={account.id}>
              {account.name}
            </option>
          ))}
        </NativeSelect>
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="categoryId">Categoría</Label>
        <NativeSelect
          id="categoryId"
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
        <Label htmlFor="subcategoryId">Subcategoría (opcional)</Label>
        <NativeSelect id="subcategoryId" name="subcategoryId" disabled={subcategories.length === 0}>
          <option value="">—</option>
          {subcategories.map((sub) => (
            <option key={sub.id} value={sub.id}>
              {sub.name}
            </option>
          ))}
        </NativeSelect>
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="expenseType">Tipo</Label>
        <NativeSelect id="expenseType" name="expenseType">
          {EXPENSE_TYPES.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </NativeSelect>
      </div>

      {state.error ? <p className="sm:col-span-2 text-sm text-destructive">{state.error}</p> : null}
      <Button type="submit" disabled={isPending} className="w-fit sm:col-span-2" size="lg">
        {isPending ? "Registrando..." : "Registrar gasto"}
      </Button>
    </form>
  );
}
