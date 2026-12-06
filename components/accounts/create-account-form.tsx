"use client";

import { useActionState } from "react";
import { FormHeading } from "@/components/ui/form-heading";
import { Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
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
    <form action={formAction} className="grid grid-cols-1 items-end gap-4 rounded-3xl p-5 neu-raised sm:grid-cols-2 sm:p-6 lg:grid-cols-[1fr_1fr_1fr_auto]">
      <FormHeading icon={<Wallet />} title="Nueva cuenta" className="lg:col-span-4" />
      <div className="flex flex-col gap-2">
        <Label htmlFor="name">Nombre</Label>
        <Input id="name" name="name" placeholder="Cuenta principal" required />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="type">Tipo</Label>
        <NativeSelect id="type" name="type">
          {ACCOUNT_TYPES.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </NativeSelect>
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="creditLimit">Límite de crédito (opcional)</Label>
        <Input id="creditLimit" name="creditLimit" type="number" step="0.01" min="0" />
      </div>
      {state.error ? <p className="text-sm text-destructive sm:col-span-2 lg:col-span-4">{state.error}</p> : null}
      <Button type="submit" disabled={isPending}>
        {isPending ? "Creando..." : "Agregar cuenta"}
      </Button>
    </form>
  );
}
