"use client";

import { useActionState, useEffect, useId, useState } from "react";
import { Target } from "lucide-react";
import { GOAL_PRIORITY_LABEL } from "@/components/goals/goal-meta";
import { Button } from "@/components/ui/button";
import { useEditableItem } from "@/components/ui/editable-item";
import { FormHeading } from "@/components/ui/form-heading";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { createGoalAction, updateGoalAction, type ActionState } from "@/lib/data/goals/actions";
import { toDateInputValue } from "@/lib/format";

export interface GoalFormValues {
  id: string;
  name: string;
  targetAmount: number;
  targetDate: Date | null;
  priority: keyof typeof GOAL_PRIORITY_LABEL;
}

const initialState: ActionState = {};

export function GoalForm({ goal }: { goal?: GoalFormValues }) {
  // Valores congelados al montar: la revalidación tras guardar no debe cambiar los defaultValue.
  const [initial] = useState(goal);
  const isEdit = Boolean(goal);
  const [state, formAction, isPending] = useActionState(isEdit ? updateGoalAction : createGoalAction, initialState);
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
          : "grid grid-cols-1 gap-4 rounded-3xl p-5 neu-raised sm:grid-cols-2 sm:p-6 lg:grid-cols-3"
      }
    >
      {isEdit ? (
        <input type="hidden" name="id" value={initial!.id} />
      ) : (
        <FormHeading
          icon={<Target />}
          title="Nueva meta"
          description="Define cuánto quieres ahorrar y, si quieres, para cuándo."
          className="lg:col-span-3"
        />
      )}
      <div className="flex flex-col gap-2">
        <Label htmlFor={fid("name")}>Nombre</Label>
        <Input id={fid("name")} name="name" placeholder="Fondo de emergencia" defaultValue={initial?.name} required />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor={fid("targetAmount")}>Monto objetivo</Label>
        <Input
          id={fid("targetAmount")}
          name="targetAmount"
          type="number"
          step="0.01"
          min="0.01"
          defaultValue={initial?.targetAmount}
          required
        />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor={fid("targetDate")}>Fecha meta (opcional)</Label>
        <Input
          id={fid("targetDate")}
          name="targetDate"
          type="date"
          defaultValue={initial?.targetDate ? toDateInputValue(initial.targetDate) : undefined}
        />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor={fid("priority")}>Prioridad</Label>
        <NativeSelect id={fid("priority")} name="priority" defaultValue={initial?.priority ?? "MEDIUM"}>
          {Object.entries(GOAL_PRIORITY_LABEL).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </NativeSelect>
      </div>
      {isEdit ? null : (
        <div className="flex flex-col gap-2">
          <Label htmlFor="initialAmount">Ya ahorrado (opcional)</Label>
          <Input id="initialAmount" name="initialAmount" type="number" step="0.01" min="0" defaultValue={0} />
        </div>
      )}
      {state.error ? <p className="text-sm text-destructive sm:col-span-2 lg:col-span-3">{state.error}</p> : null}
      <Button type="submit" disabled={isPending} className="w-fit sm:col-span-2 lg:col-span-3" size="lg">
        {isEdit ? (isPending ? "Guardando..." : "Guardar cambios") : isPending ? "Creando..." : "Crear meta"}
      </Button>
    </form>
  );
}
