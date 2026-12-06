"use client";

import { useActionState } from "react";
import { ArrowRightLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { FormHeading } from "@/components/ui/form-heading";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { createTransferAction, type ActionState } from "@/lib/data/transfers/actions";

interface CreateTransferFormProps {
  accounts: { id: string; name: string }[];
}

const initialState: ActionState = {};

export function CreateTransferForm({ accounts }: CreateTransferFormProps) {
  const [state, formAction, isPending] = useActionState(createTransferAction, initialState);

  return (
    <form action={formAction} className="grid grid-cols-1 gap-4 sm:grid-cols-2 rounded-3xl p-5 neu-raised sm:p-6">
      <FormHeading icon={<ArrowRightLeft />} title="Nueva transferencia" description="Mueve dinero entre tus cuentas (no cuenta como gasto)." />
      <div className="flex flex-col gap-2">
        <Label htmlFor="fromAccountId">Desde</Label>
        <NativeSelect id="fromAccountId" name="fromAccountId" required>
          {accounts.map((account) => (
            <option key={account.id} value={account.id}>
              {account.name}
            </option>
          ))}
        </NativeSelect>
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="toAccountId">Hacia</Label>
        <NativeSelect id="toAccountId" name="toAccountId" required>
          {accounts.map((account) => (
            <option key={account.id} value={account.id}>
              {account.name}
            </option>
          ))}
        </NativeSelect>
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="amount">Monto</Label>
        <Input id="amount" name="amount" type="number" step="0.01" min="0" required />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="date">Fecha</Label>
        <Input id="date" name="date" type="date" required />
      </div>
      {state.error ? <p className="sm:col-span-2 text-sm text-destructive">{state.error}</p> : null}
      <Button type="submit" disabled={isPending} className="w-fit sm:col-span-2" size="lg">
        {isPending ? "Registrando..." : "Registrar transferencia"}
      </Button>
    </form>
  );
}
