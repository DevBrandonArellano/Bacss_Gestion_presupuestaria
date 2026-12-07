"use client";

import { useActionState, useEffect, useId, useState } from "react";
import { Target } from "lucide-react";
import { GOAL_PRIORITIES, type GoalPriority } from "@/components/goals/goal-meta";
import { Button } from "@/components/ui/button";
import { useEditableItem } from "@/components/ui/editable-item";
import { FormHeading } from "@/components/ui/form-heading";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { createGoalAction, updateGoalAction, type ActionState } from "@/lib/data/goals/actions";
import { toDateInputValue } from "@/lib/format";
import { useI18n } from "@/components/i18n/i18n-provider";

export interface GoalFormValues {
  id: string;
  name: string;
  targetAmount: number;
  targetDate: Date | null;
  priority: GoalPriority;
}

const initialState: ActionState = {};

export function GoalForm({ goal }: { goal?: GoalFormValues }) {
  // Valores congelados al montar: la revalidación tras guardar no debe cambiar los defaultValue.
  const [initial] = useState(goal);
  const isEdit = Boolean(goal);
  const [state, formAction, isPending] = useActionState(isEdit ? updateGoalAction : createGoalAction, initialState);
  const { close } = useEditableItem();
  const { d } = useI18n();
  const t = d.goals.form;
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
          title={t.title}
          description={t.description}
          className="lg:col-span-3"
        />
      )}
      <div className="flex flex-col gap-2">
        <Label htmlFor={fid("name")}>{t.name}</Label>
        <Input id={fid("name")} name="name" placeholder={t.namePlaceholder} defaultValue={initial?.name} required />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor={fid("targetAmount")}>{t.target}</Label>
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
        <Label htmlFor={fid("targetDate")}>{t.targetDate}</Label>
        <Input
          id={fid("targetDate")}
          name="targetDate"
          type="date"
          defaultValue={initial?.targetDate ? toDateInputValue(initial.targetDate) : undefined}
        />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor={fid("priority")}>{t.priority}</Label>
        <NativeSelect id={fid("priority")} name="priority" defaultValue={initial?.priority ?? "MEDIUM"}>
          {GOAL_PRIORITIES.map((value) => (
            <option key={value} value={value}>
              {d.goals.priorities[value]}
            </option>
          ))}
        </NativeSelect>
      </div>
      {isEdit ? null : (
        <div className="flex flex-col gap-2">
          <Label htmlFor="initialAmount">{t.initial}</Label>
          <Input id="initialAmount" name="initialAmount" type="number" step="0.01" min="0" defaultValue={0} />
        </div>
      )}
      {state.error ? <p className="text-sm text-destructive sm:col-span-2 lg:col-span-3">{state.error}</p> : null}
      <Button type="submit" disabled={isPending} className="w-fit sm:col-span-2 lg:col-span-3" size="lg">
        {isEdit ? (isPending ? d.common.saving : d.common.saveChanges) : isPending ? t.creating : t.submit}
      </Button>
    </form>
  );
}
