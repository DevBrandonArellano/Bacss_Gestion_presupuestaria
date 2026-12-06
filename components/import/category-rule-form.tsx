"use client";

import { useActionState, useEffect, useRef } from "react";
import { CategoryOptions, type CategoryOptionGroup } from "@/components/import/category-options";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { createCategoryRuleAction, type ActionState } from "@/lib/data/import/actions";

const initialState: ActionState = {};

export function CategoryRuleForm({ categories }: { categories: CategoryOptionGroup[] }) {
  const [state, formAction, isPending] = useActionState(createCategoryRuleAction, initialState);
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state.success) formRef.current?.reset();
  }, [state]);

  return (
    <form ref={formRef} action={formAction} className="grid grid-cols-1 gap-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
      <div className="flex flex-col gap-2">
        <Label htmlFor="pattern">Si la descripción contiene</Label>
        <Input id="pattern" name="pattern" placeholder="netflix" maxLength={100} required />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="ruleCategoryId">Usar la categoría</Label>
        <NativeSelect id="ruleCategoryId" name="categoryId" required>
          <optgroup label="Gastos">
            <CategoryOptions categories={categories} kind="EXPENSE" />
          </optgroup>
          <optgroup label="Ingresos">
            <CategoryOptions categories={categories} kind="INCOME" />
          </optgroup>
        </NativeSelect>
      </div>
      <Button type="submit" disabled={isPending} size="lg">
        {isPending ? "Guardando..." : "Agregar regla"}
      </Button>
      {state.error ? <p className="text-sm text-destructive sm:col-span-3">{state.error}</p> : null}
    </form>
  );
}
