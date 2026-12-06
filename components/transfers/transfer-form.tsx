"use client";

import { useActionState, useEffect, useId, useState } from "react";
import { ArrowRightLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useEditableItem } from "@/components/ui/editable-item";
import { FormHeading } from "@/components/ui/form-heading";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { createTransferAction, updateTransferAction, type ActionState } from "@/lib/data/transfers/actions";

export interface TransferFormValues {
  id: string;
  fromAccountId: string;
  toAccountId: string;
  amount: number;
  /** yyyy-mm-dd */
  date: string;
}

interface TransferFormProps {
  accounts: { id: string; name: string }[];
  transfer?: TransferFormValues;
}

const initialState: ActionState = {};

export function TransferForm({ accounts, transfer }: TransferFormProps) {
  // Valores congelados al montar: la revalidación tras guardar no debe cambiar los defaultValue.
  const [initial] = useState(transfer);
  const isEdit = Boolean(transfer);
  const [state, formAction, isPending] = useActionState(isEdit ? updateTransferAction : createTransferAction, initialState);
  const { close } = useEditableItem();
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
          icon={<ArrowRightLeft />}
          title="Nueva transferencia"
          description="Mueve dinero entre tus cuentas (no cuenta como gasto)."
        />
      )}
      <div className="flex flex-col gap-2">
        <Label htmlFor={fid("fromAccountId")}>Desde</Label>
        <NativeSelect id={fid("fromAccountId")} name="fromAccountId" defaultValue={initial?.fromAccountId} required>
          {accounts.map((account) => (
            <option key={account.id} value={account.id}>
              {account.name}
            </option>
          ))}
        </NativeSelect>
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor={fid("toAccountId")}>Hacia</Label>
        <NativeSelect
          id={fid("toAccountId")}
          name="toAccountId"
          defaultValue={initial?.toAccountId ?? accounts[1]?.id}
          required
        >
          {accounts.map((account) => (
            <option key={account.id} value={account.id}>
              {account.name}
            </option>
          ))}
        </NativeSelect>
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor={fid("amount")}>Monto</Label>
        <Input id={fid("amount")} name="amount" type="number" step="0.01" min="0" defaultValue={initial?.amount} required />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor={fid("date")}>Fecha</Label>
        <Input id={fid("date")} name="date" type="date" defaultValue={initial?.date} required />
      </div>
      {state.error ? <p className="text-sm text-destructive sm:col-span-2">{state.error}</p> : null}
      <Button type="submit" disabled={isPending} className="w-fit sm:col-span-2" size="lg">
        {isEdit
          ? isPending
            ? "Guardando..."
            : "Guardar cambios"
          : isPending
            ? "Registrando..."
            : "Registrar transferencia"}
      </Button>
    </form>
  );
}
