"use client";

import { useActionState, useEffect, useId, useState } from "react";
import { ArrowDownCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useEditableItem } from "@/components/ui/editable-item";
import { FormHeading } from "@/components/ui/form-heading";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { createIncomeAction, updateIncomeAction, type ActionState } from "@/lib/data/incomes/actions";

export interface IncomeFormValues {
  id: string;
  description: string;
  amount: number;
  /** yyyy-mm-dd */
  date: string;
  accountId: string;
  categoryId: string;
}

interface IncomeFormProps {
  categories: { id: string; name: string }[];
  accounts: { id: string; name: string }[];
  income?: IncomeFormValues;
}

const initialState: ActionState = {};

export function IncomeForm({ categories, accounts, income }: IncomeFormProps) {
  // Valores congelados al montar: la revalidación tras guardar no debe cambiar los defaultValue.
  const [initial] = useState(income);
  const isEdit = Boolean(income);
  const [state, formAction, isPending] = useActionState(isEdit ? updateIncomeAction : createIncomeAction, initialState);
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
        <FormHeading icon={<ArrowDownCircle />} title="Nuevo ingreso" description="Suma al disponible del período." />
      )}
      <div className="flex flex-col gap-2">
        <Label htmlFor={fid("description")}>Descripción</Label>
        <Input id={fid("description")} name="description" defaultValue={initial?.description} required />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor={fid("amount")}>Monto</Label>
        <Input id={fid("amount")} name="amount" type="number" step="0.01" min="0" defaultValue={initial?.amount} required />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor={fid("date")}>Fecha</Label>
        <Input id={fid("date")} name="date" type="date" defaultValue={initial?.date} required />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor={fid("accountId")}>Cuenta</Label>
        <NativeSelect id={fid("accountId")} name="accountId" defaultValue={initial?.accountId} required>
          {accounts.map((account) => (
            <option key={account.id} value={account.id}>
              {account.name}
            </option>
          ))}
        </NativeSelect>
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor={fid("categoryId")}>Categoría</Label>
        <NativeSelect id={fid("categoryId")} name="categoryId" defaultValue={initial?.categoryId} required>
          {categories.map((category) => (
            <option key={category.id} value={category.id}>
              {category.name}
            </option>
          ))}
        </NativeSelect>
      </div>

      {state.error ? <p className="text-sm text-destructive sm:col-span-2">{state.error}</p> : null}
      <Button type="submit" disabled={isPending} className="w-fit sm:col-span-2" size="lg">
        {isEdit ? (isPending ? "Guardando..." : "Guardar cambios") : isPending ? "Registrando..." : "Registrar ingreso"}
      </Button>
    </form>
  );
}
