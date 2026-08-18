"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createIncomeAction, type ActionState } from "@/lib/data/incomes/actions";

interface CreateIncomeFormProps {
  categories: { id: string; name: string }[];
  accounts: { id: string; name: string }[];
}

const initialState: ActionState = {};

const selectClassName =
  "h-8 rounded-lg border border-input bg-transparent px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50";

export function CreateIncomeForm({ categories, accounts }: CreateIncomeFormProps) {
  const [state, formAction, isPending] = useActionState(createIncomeAction, initialState);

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
        <select id="categoryId" name="categoryId" className={selectClassName} required>
          {categories.map((category) => (
            <option key={category.id} value={category.id}>
              {category.name}
            </option>
          ))}
        </select>
      </div>

      {state.error ? <p className="col-span-2 text-sm text-destructive">{state.error}</p> : null}
      <Button type="submit" disabled={isPending} className="col-span-2 w-fit">
        {isPending ? "Registrando..." : "Registrar ingreso"}
      </Button>
    </form>
  );
}
