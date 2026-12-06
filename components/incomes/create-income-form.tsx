"use client";

import { useActionState } from "react";
import { ArrowDownCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { FormHeading } from "@/components/ui/form-heading";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { createIncomeAction, type ActionState } from "@/lib/data/incomes/actions";

interface CreateIncomeFormProps {
  categories: { id: string; name: string }[];
  accounts: { id: string; name: string }[];
}

const initialState: ActionState = {};

export function CreateIncomeForm({ categories, accounts }: CreateIncomeFormProps) {
  const [state, formAction, isPending] = useActionState(createIncomeAction, initialState);

  return (
    <form action={formAction} className="grid grid-cols-1 gap-4 sm:grid-cols-2 rounded-3xl p-5 neu-raised sm:p-6">
      <FormHeading icon={<ArrowDownCircle />} title="Nuevo ingreso" description="Suma al disponible del período." />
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
        <NativeSelect id="categoryId" name="categoryId" required>
          {categories.map((category) => (
            <option key={category.id} value={category.id}>
              {category.name}
            </option>
          ))}
        </NativeSelect>
      </div>

      {state.error ? <p className="sm:col-span-2 text-sm text-destructive">{state.error}</p> : null}
      <Button type="submit" disabled={isPending} className="w-fit sm:col-span-2" size="lg">
        {isPending ? "Registrando..." : "Registrar ingreso"}
      </Button>
    </form>
  );
}
