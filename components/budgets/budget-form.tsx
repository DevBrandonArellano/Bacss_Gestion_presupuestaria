"use client";

import { useActionState, useEffect, useId, useState } from "react";
import { PiggyBank } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useEditableItem } from "@/components/ui/editable-item";
import { FormHeading } from "@/components/ui/form-heading";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { createBudgetAction, updateBudgetAction, type BudgetActionState } from "@/lib/data/budgets/actions";

export interface BudgetFormValues {
  id: string;
  name: string;
  periodType: string;
  /** yyyy-mm-dd */
  startDate: string;
  endDate: string;
  totalAmount: number;
  allowFlexible: boolean;
  allocations: { categoryId: string; categoryName: string; amount: number }[];
}

interface BudgetFormProps {
  /** Categorías de gasto principales activas. */
  categories: { id: string; name: string }[];
  budget?: BudgetFormValues;
}

const initialState: BudgetActionState = {};

const PERIOD_OPTIONS = [
  { value: "MONTHLY", label: "Mensual" },
  { value: "QUARTERLY", label: "Trimestral" },
  { value: "SEMIANNUAL", label: "Semestral" },
  { value: "ANNUAL", label: "Anual" },
  { value: "CUSTOM", label: "Personalizado" },
];

export function BudgetForm({ categories, budget }: BudgetFormProps) {
  // Valores congelados al montar: la revalidación tras guardar no debe cambiar los defaultValue.
  const [initial] = useState(budget);
  const isEdit = Boolean(budget);
  const [state, formAction, isPending] = useActionState(isEdit ? updateBudgetAction : createBudgetAction, initialState);
  const { close } = useEditableItem();
  const uid = useId();
  const fid = (name: string) => (isEdit ? `${name}-${uid}` : name);

  useEffect(() => {
    if (isEdit && state.success) close();
  }, [isEdit, state, close]);

  // Al editar se muestran también las categorías ya asignadas aunque hoy estén desactivadas.
  const amountByCategory = new Map(initial?.allocations.map((a) => [a.categoryId, a.amount]));
  const rows = [
    ...categories,
    ...(initial?.allocations ?? [])
      .filter((a) => !categories.some((c) => c.id === a.categoryId))
      .map((a) => ({ id: a.categoryId, name: a.categoryName })),
  ];

  return (
    <form
      action={formAction}
      className={isEdit ? "flex flex-col gap-4" : "flex flex-col gap-4 rounded-3xl p-5 neu-raised sm:p-6"}
    >
      {isEdit ? (
        <input type="hidden" name="id" value={initial!.id} />
      ) : (
        <FormHeading icon={<PiggyBank />} title="Nuevo presupuesto" description="Define el período, el total y cómo se reparte." />
      )}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-2">
          <Label htmlFor={fid("name")}>Nombre</Label>
          <Input id={fid("name")} name="name" placeholder="Agosto 2026" defaultValue={initial?.name} required />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor={fid("periodType")}>Período</Label>
          <NativeSelect id={fid("periodType")} name="periodType" defaultValue={initial?.periodType ?? "MONTHLY"}>
            {PERIOD_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </NativeSelect>
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor={fid("startDate")}>Fecha inicial</Label>
          <Input id={fid("startDate")} name="startDate" type="date" defaultValue={initial?.startDate} required />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor={fid("endDate")}>Fecha final</Label>
          <Input id={fid("endDate")} name="endDate" type="date" defaultValue={initial?.endDate} required />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor={fid("totalAmount")}>Presupuesto total</Label>
          <Input
            id={fid("totalAmount")}
            name="totalAmount"
            type="number"
            step="0.01"
            min="0"
            defaultValue={initial?.totalAmount}
            required
          />
        </div>
        <div className="flex items-end gap-3 pb-2.5">
          <input
            id={fid("allowFlexible")}
            name="allowFlexible"
            type="checkbox"
            defaultChecked={initial?.allowFlexible}
            className="size-5 cursor-pointer rounded-md accent-primary"
          />
          <Label htmlFor={fid("allowFlexible")}>Permitir presupuesto flexible</Label>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-x-8 gap-y-3 rounded-2xl p-4 neu-inset-sm md:grid-cols-2">
        <div className="flex flex-col gap-0.5 md:col-span-2">
          <span className="text-sm font-bold">Asignación por categoría</span>
          {isEdit ? (
            <span className="text-xs text-muted-foreground">
              Pon $0 para quitar una categoría; si ya tiene gastos en el período, se conserva en $0.
            </span>
          ) : null}
        </div>
        {rows.map((category) => (
          <div key={category.id} className="flex items-center justify-between gap-2">
            <input type="hidden" name="categoryId" value={category.id} />
            <span className="min-w-0 flex-1 truncate text-sm font-medium">{category.name}</span>
            <Input
              name="categoryAmount"
              type="number"
              step="0.01"
              min="0"
              aria-label={`Monto asignado a ${category.name}`}
              defaultValue={amountByCategory.get(category.id) ?? 0}
              className="max-w-[140px]"
            />
          </div>
        ))}
      </div>

      {state.error ? <p className="text-sm text-destructive">{state.error}</p> : null}
      <Button type="submit" size="lg" className="w-fit" disabled={isPending}>
        {isEdit ? (isPending ? "Guardando..." : "Guardar cambios") : isPending ? "Creando..." : "Crear presupuesto"}
      </Button>
    </form>
  );
}
