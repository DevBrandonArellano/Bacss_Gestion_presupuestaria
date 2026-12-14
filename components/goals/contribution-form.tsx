"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { addContributionAction, type ActionState } from "@/lib/data/goals/actions";
import { useI18n } from "@/components/i18n/i18n-provider";

const initialState: ActionState = {};

/** Registrar un aporte o un retiro de la meta. `today` llega del servidor (yyyy-mm-dd) para no depender de la zona del navegador. */
export function ContributionForm({ goalId, today }: { goalId: string; today: string }) {
  const [state, formAction, isPending] = useActionState(addContributionAction, initialState);
  const formRef = useRef<HTMLFormElement>(null);
  const { d } = useI18n();
  const t = d.goals.form;
  const [defaultDate] = useState(today);

  useEffect(() => {
    if (state.success) formRef.current?.reset();
  }, [state]);

  return (
    <form ref={formRef} action={formAction} className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <input type="hidden" name="goalId" value={goalId} />
      <div className="flex flex-col gap-2">
        <Label htmlFor="kind">{t.kind}</Label>
        <NativeSelect id="kind" name="kind" defaultValue="DEPOSIT">
          <option value="DEPOSIT">{d.goals.detail.deposit}</option>
          <option value="WITHDRAWAL">{d.goals.detail.withdrawal}</option>
        </NativeSelect>
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="amount">{t.amount}</Label>
        <Input id="amount" name="amount" type="number" step="0.01" min="0.01" required />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="date">{t.date}</Label>
        <Input id="date" name="date" type="date" defaultValue={defaultDate} required />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="note">{t.note}</Label>
        <Input id="note" name="note" maxLength={200} placeholder={t.notePlaceholder} />
      </div>
      {state.error ? (
        <p role="alert" className="text-sm text-destructive sm:col-span-2 lg:col-span-4">
          {state.error}
        </p>
      ) : null}
      <Button type="submit" disabled={isPending} className="w-fit sm:col-span-2 lg:col-span-4" size="lg">
        {isPending ? d.common.saving : t.register}
      </Button>
    </form>
  );
}
