"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createTransferAction, type ActionState } from "@/lib/data/transfers/actions";

interface CreateTransferFormProps {
  accounts: { id: string; name: string }[];
}

const initialState: ActionState = {};

const selectClassName =
  "h-8 rounded-lg border border-input bg-transparent px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50";

export function CreateTransferForm({ accounts }: CreateTransferFormProps) {
  const [state, formAction, isPending] = useActionState(createTransferAction, initialState);

  return (
    <form action={formAction} className="grid grid-cols-2 gap-3 rounded-lg border border-border p-4">
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="fromAccountId">Desde</Label>
        <select id="fromAccountId" name="fromAccountId" className={selectClassName} required>
          {accounts.map((account) => (
            <option key={account.id} value={account.id}>
              {account.name}
            </option>
          ))}
        </select>
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="toAccountId">Hacia</Label>
        <select id="toAccountId" name="toAccountId" className={selectClassName} required>
          {accounts.map((account) => (
            <option key={account.id} value={account.id}>
              {account.name}
            </option>
          ))}
        </select>
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="amount">Monto</Label>
        <Input id="amount" name="amount" type="number" step="0.01" min="0" required />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="date">Fecha</Label>
        <Input id="date" name="date" type="date" required />
      </div>
      {state.error ? <p className="col-span-2 text-sm text-destructive">{state.error}</p> : null}
      <Button type="submit" disabled={isPending} className="col-span-2 w-fit">
        {isPending ? "Registrando..." : "Registrar transferencia"}
      </Button>
    </form>
  );
}
