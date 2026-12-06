"use client";

import { useActionState, useState } from "react";
import { Repeat } from "lucide-react";
import { FREQUENCY_LABEL } from "@/components/recurring/recurring-meta";
import { Button } from "@/components/ui/button";
import { FormHeading } from "@/components/ui/form-heading";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { createRecurringRuleAction, type ActionState } from "@/lib/data/recurring/actions";

interface Option {
  id: string;
  name: string;
}

interface CategoryOption extends Option {
  subcategories: Option[];
}

interface RecurringFormProps {
  accounts: Option[];
  expenseCategories: CategoryOption[];
  incomeCategories: Option[];
  /** yyyy-mm-dd calculado en el servidor. */
  today: string;
}

const initialState: ActionState = {};

export function RecurringForm({ accounts, expenseCategories, incomeCategories, today }: RecurringFormProps) {
  const [state, formAction, isPending] = useActionState(createRecurringRuleAction, initialState);
  const [type, setType] = useState<"EXPENSE" | "INCOME">("EXPENSE");
  const categories = type === "EXPENSE" ? expenseCategories : incomeCategories;
  const [categoryId, setCategoryId] = useState(expenseCategories[0]?.id ?? "");
  const subcategories = type === "EXPENSE" ? (expenseCategories.find((c) => c.id === categoryId)?.subcategories ?? []) : [];
  const [defaultDate] = useState(today);

  function changeType(next: "EXPENSE" | "INCOME") {
    setType(next);
    setCategoryId((next === "EXPENSE" ? expenseCategories : incomeCategories)[0]?.id ?? "");
  }

  return (
    <form action={formAction} className="grid grid-cols-1 gap-4 rounded-3xl p-5 neu-raised sm:grid-cols-2 sm:p-6 lg:grid-cols-3">
      <FormHeading
        icon={<Repeat />}
        title="Nueva regla recurrente"
        description="Arriendo, sueldo, suscripciones: se registran solos en cada fecha."
        className="lg:col-span-3"
      />
      <div className="flex flex-col gap-2">
        <Label htmlFor="type">Tipo</Label>
        <NativeSelect id="type" name="type" value={type} onChange={(event) => changeType(event.target.value as "EXPENSE" | "INCOME")}>
          <option value="EXPENSE">Gasto</option>
          <option value="INCOME">Ingreso</option>
        </NativeSelect>
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="description">Descripción</Label>
        <Input id="description" name="description" placeholder="Arriendo" maxLength={200} required />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="amount">Monto</Label>
        <Input id="amount" name="amount" type="number" step="0.01" min="0.01" required />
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
        <NativeSelect id="categoryId" name="categoryId" value={categoryId} onChange={(event) => setCategoryId(event.target.value)} required>
          {categories.map((category) => (
            <option key={category.id} value={category.id}>
              {category.name}
            </option>
          ))}
        </NativeSelect>
      </div>
      {type === "EXPENSE" ? (
        <div className="flex flex-col gap-2">
          <Label htmlFor="subcategoryId">Subcategoría (opcional)</Label>
          <NativeSelect id="subcategoryId" name="subcategoryId" disabled={subcategories.length === 0} key={categoryId}>
            <option value="">Sin subcategoría</option>
            {subcategories.map((sub) => (
              <option key={sub.id} value={sub.id}>
                {sub.name}
              </option>
            ))}
          </NativeSelect>
        </div>
      ) : null}
      <div className="flex flex-col gap-2">
        <Label htmlFor="frequency">Frecuencia</Label>
        <NativeSelect id="frequency" name="frequency" defaultValue="MONTHLY">
          {Object.entries(FREQUENCY_LABEL).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </NativeSelect>
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="startDate">Primera fecha</Label>
        <Input id="startDate" name="startDate" type="date" defaultValue={defaultDate} required />
      </div>
      <label className="flex items-center gap-3 self-end rounded-2xl p-3 text-sm neu-inset-sm">
        <input type="checkbox" name="autoConfirm" className="size-5 accent-primary" />
        <span>
          <span className="block font-bold">Registrar sin preguntar</span>
          <span className="block text-xs text-muted-foreground">Si no, cada fecha queda pendiente de tu confirmación.</span>
        </span>
      </label>
      {state.error ? <p className="text-sm text-destructive sm:col-span-2 lg:col-span-3">{state.error}</p> : null}
      <Button type="submit" disabled={isPending || accounts.length === 0} className="w-fit sm:col-span-2 lg:col-span-3" size="lg">
        {isPending ? "Creando..." : "Crear regla"}
      </Button>
    </form>
  );
}
