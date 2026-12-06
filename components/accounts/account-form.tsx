"use client";

import { useActionState, useEffect, useId, useState } from "react";
import { Wallet } from "lucide-react";
import { ACCOUNT_TYPE_META } from "@/components/accounts/account-meta";
import { Button } from "@/components/ui/button";
import { useEditableItem } from "@/components/ui/editable-item";
import { FormHeading } from "@/components/ui/form-heading";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { createAccountAction, updateAccountAction, type ActionState } from "@/lib/data/accounts/actions";

export interface AccountFormValues {
  id: string;
  name: string;
  type: string;
  /** Saldo inicial guardado (en tarjetas, negativo = deuda). */
  openingBalance: number;
  creditLimit: number | null;
  statementDay: number | null;
  dueDay: number | null;
}

const initialState: ActionState = {};

export function AccountForm({ account }: { account?: AccountFormValues }) {
  // Valores congelados al montar: la revalidación tras guardar no debe cambiar los defaultValue.
  const [initial] = useState(account);
  const isEdit = Boolean(account);
  const [state, formAction, isPending] = useActionState(isEdit ? updateAccountAction : createAccountAction, initialState);
  const [type, setType] = useState(initial?.type ?? "BANK");
  const isCreditCard = type === "CREDIT_CARD";
  const { close } = useEditableItem();
  const uid = useId();
  const fid = (name: string) => (isEdit ? `${name}-${uid}` : name);

  useEffect(() => {
    if (isEdit && state.success) close();
  }, [isEdit, state, close]);

  // En tarjetas se muestra la deuda como número positivo.
  const openingDefault = initial ? (isCreditCard ? -initial.openingBalance : initial.openingBalance) : undefined;

  return (
    <form
      action={formAction}
      className={
        isEdit
          ? "grid grid-cols-1 gap-4 sm:grid-cols-2"
          : "grid grid-cols-1 gap-4 rounded-3xl p-5 neu-raised sm:grid-cols-2 sm:p-6 lg:grid-cols-3"
      }
    >
      {isEdit ? (
        <input type="hidden" name="id" value={initial!.id} />
      ) : (
        <FormHeading
          icon={<Wallet />}
          title="Nueva cuenta"
          description="El saldo inicial es lo que tiene hoy; los movimientos lo actualizan."
          className="lg:col-span-3"
        />
      )}
      <div className="flex flex-col gap-2">
        <Label htmlFor={fid("name")}>Nombre</Label>
        <Input id={fid("name")} name="name" placeholder="Cuenta principal" defaultValue={initial?.name} required />
      </div>
      {isEdit ? null : (
        <div className="flex flex-col gap-2">
          <Label htmlFor="type">Tipo</Label>
          <NativeSelect id="type" name="type" value={type} onChange={(event) => setType(event.target.value)}>
            {Object.entries(ACCOUNT_TYPE_META).map(([value, meta]) => (
              <option key={value} value={value}>
                {meta.label}
              </option>
            ))}
          </NativeSelect>
        </div>
      )}
      <div className="flex flex-col gap-2">
        <Label htmlFor={fid("openingAmount")}>{isCreditCard ? "Deuda inicial" : "Saldo inicial"}</Label>
        <Input
          id={fid("openingAmount")}
          name="openingAmount"
          type="number"
          step="0.01"
          min={isCreditCard ? "0" : undefined}
          defaultValue={openingDefault ?? 0}
        />
      </div>
      {isCreditCard ? (
        <>
          <div className="flex flex-col gap-2">
            <Label htmlFor={fid("creditLimit")}>Cupo de la tarjeta</Label>
            <Input
              id={fid("creditLimit")}
              name="creditLimit"
              type="number"
              step="0.01"
              min="0"
              defaultValue={initial?.creditLimit ?? undefined}
            />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor={fid("statementDay")}>Día de corte (opcional)</Label>
            <Input
              id={fid("statementDay")}
              name="statementDay"
              type="number"
              min="1"
              max="31"
              defaultValue={initial?.statementDay ?? undefined}
            />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor={fid("dueDay")}>Día de pago (opcional)</Label>
            <Input id={fid("dueDay")} name="dueDay" type="number" min="1" max="31" defaultValue={initial?.dueDay ?? undefined} />
          </div>
        </>
      ) : null}
      {state.error ? <p className="text-sm text-destructive sm:col-span-2 lg:col-span-3">{state.error}</p> : null}
      <Button type="submit" disabled={isPending} className="w-fit sm:col-span-2 lg:col-span-3" size="lg">
        {isEdit ? (isPending ? "Guardando..." : "Guardar cambios") : isPending ? "Creando..." : "Agregar cuenta"}
      </Button>
    </form>
  );
}
