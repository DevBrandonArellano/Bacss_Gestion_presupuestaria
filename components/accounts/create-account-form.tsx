"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createAccountAction, type ActionState } from "@/lib/data/accounts/actions";

const ACCOUNT_TYPES = [
  { value: "BANK", label: "Cuenta bancaria" },
  { value: "CASH", label: "Efectivo" },
  { value: "CREDIT_CARD", label: "Tarjeta de crédito" },
  { value: "DEBIT_CARD", label: "Tarjeta débito" },
  { value: "SAVINGS", label: "Cuenta de ahorro" },
  { value: "INVESTMENT", label: "Inversión" },
  { value: "OTHER", label: "Otro" },
];

const initialState: ActionState = {};

export function CreateAccountForm() {
  const [state, formAction, isPending] = useActionState(createAccountAction, initialState);

  return (
    <form action={formAction} className="flex flex-wrap items-end gap-2 rounded-lg border border-border p-4">
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="name">Nombre</Label>
        <Input id="name" name="name" placeholder="Cuenta principal" required />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="type">Tipo</Label>
        <select
          id="type"
          name="type"
          className="h-8 rounded-lg border border-input bg-transparent px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          {ACCOUNT_TYPES.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="creditLimit">Límite de crédito (opcional)</Label>
        <Input id="creditLimit" name="creditLimit" type="number" step="0.01" min="0" className="max-w-[160px]" />
      </div>
      {state.error ? <p className="text-sm text-destructive">{state.error}</p> : null}
      <Button type="submit" disabled={isPending}>
        {isPending ? "Creando..." : "Agregar cuenta"}
      </Button>
    </form>
  );
}
