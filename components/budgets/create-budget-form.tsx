"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
    <form action={formAction} className="flex flex-col gap-4 rounded-lg border border-border p-4">
      <div className="grid grid-cols-2 gap-3">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="name">Nombre</Label>
          <Input id="name" name="name" placeholder="Agosto 2026" required />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="periodType">Período</Label>
          <select
            id="periodType"
            name="periodType"
            defaultValue="MONTHLY"
            className="h-8 rounded-lg border border-input bg-transparent px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            {PERIOD_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="startDate">Fecha inicial</Label>
          <Input id="startDate" name="startDate" type="date" required />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="endDate">Fecha final</Label>
          <Input id="endDate" name="endDate" type="date" required />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="totalAmount">Presupuesto total</Label>
          <Input id="totalAmount" name="totalAmount" type="number" step="0.01" min="0" required />
        </div>
        <div className="flex items-end gap-2 pb-1.5">
          <input id="allowFlexible" name="allowFlexible" type="checkbox" className="size-4" />
          <Label htmlFor="allowFlexible">Permitir presupuesto flexible</Label>
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <span className="text-sm font-medium">Asignación por categoría</span>
        {categories.map((category) => (
          <div key={category.id} className="flex items-center gap-2">
            <input type="hidden" name="categoryId" value={category.id} />
            <span className="w-40 text-sm">{category.name}</span>
            <Input name="categoryAmount" type="number" step="0.01" min="0" defaultValue="0" className="max-w-[140px]" />
          </div>
        ))}
      </div>

      {state.error ? <p className="text-sm text-destructive">{state.error}</p> : null}
      <Button type="submit" disabled={isPending}>
        {isPending ? "Creando..." : "Crear presupuesto"}
      </Button>
    </form>
  );
}
