"use client";

import { useActionState } from "react";
import { FormHeading } from "@/components/ui/form-heading";
import { PiggyBank } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { createBudgetAction, type BudgetActionState } from "@/lib/data/budgets/actions";

interface CreateBudgetFormProps {
  categories: { id: string; name: string }[];
}

const initialState: BudgetActionState = {};

const PERIOD_OPTIONS = [
  { value: "MONTHLY", label: "Mensual" },
  { value: "QUARTERLY", label: "Trimestral" },
  { value: "SEMIANNUAL", label: "Semestral" },
  { value: "ANNUAL", label: "Anual" },
  { value: "CUSTOM", label: "Personalizado" },
];

export function CreateBudgetForm({ categories }: CreateBudgetFormProps) {
  const [state, formAction, isPending] = useActionState(createBudgetAction, initialState);

  return (
    <form action={formAction} className="flex flex-col gap-4 rounded-3xl p-5 neu-raised sm:p-6">
      <FormHeading icon={<PiggyBank />} title="Nuevo presupuesto" description="Define el período, el total y cómo se reparte." />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-2">
          <Label htmlFor="name">Nombre</Label>
          <Input id="name" name="name" placeholder="Agosto 2026" required />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="periodType">Período</Label>
          <NativeSelect id="periodType" name="periodType" defaultValue="MONTHLY">
            {PERIOD_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </NativeSelect>
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="startDate">Fecha inicial</Label>
          <Input id="startDate" name="startDate" type="date" required />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="endDate">Fecha final</Label>
          <Input id="endDate" name="endDate" type="date" required />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="totalAmount">Presupuesto total</Label>
          <Input id="totalAmount" name="totalAmount" type="number" step="0.01" min="0" required />
        </div>
        <div className="flex items-end gap-3 pb-2.5">
          <input
            id="allowFlexible"
            name="allowFlexible"
            type="checkbox"
            className="size-5 cursor-pointer rounded-md accent-primary"
          />
          <Label htmlFor="allowFlexible">Permitir presupuesto flexible</Label>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-x-8 gap-y-3 rounded-2xl p-4 neu-inset-sm md:grid-cols-2">
        <span className="text-sm font-bold md:col-span-2">Asignación por categoría</span>
        {categories.map((category) => (
          <div key={category.id} className="flex items-center justify-between gap-2">
            <input type="hidden" name="categoryId" value={category.id} />
            <span className="min-w-0 flex-1 truncate text-sm font-medium">{category.name}</span>
            <Input name="categoryAmount" type="number" step="0.01" min="0" defaultValue="0" className="max-w-[140px]" />
          </div>
        ))}
      </div>

      {state.error ? <p className="text-sm text-destructive">{state.error}</p> : null}
      <Button type="submit" size="lg" className="w-fit" disabled={isPending}>
        {isPending ? "Creando..." : "Crear presupuesto"}
      </Button>
    </form>
  );
}
