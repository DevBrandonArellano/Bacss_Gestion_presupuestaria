"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { addContributionAction, type ActionState } from "@/lib/data/goals/actions";

const initialState: ActionState = {};

/** Registrar un aporte o un retiro de la meta. `today` llega del servidor (yyyy-mm-dd) para no depender de la zona del navegador. */
export function ContributionForm({ goalId, today }: { goalId: string; today: string }) {
  const [state, formAction, isPending] = useActionState(addContributionAction, initialState);
  const formRef = useRef<HTMLFormElement>(null);
  const [defaultDate] = useState(today);

  useEffect(() => {
    if (state.success) formRef.current?.reset();
  }, [state]);

  return (
    <form ref={formRef} action={formAction} className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <input type="hidden" name="goalId" value={goalId} />
      <div className="flex flex-col gap-2">
        <Label htmlFor="kind">Movimiento</Label>
        <NativeSelect id="kind" name="kind" defaultValue="DEPOSIT">
          <option value="DEPOSIT">Aporte</option>
          <option value="WITHDRAWAL">Retiro</option>
        </NativeSelect>
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="amount">Monto</Label>
        <Input id="amount" name="amount" type="number" step="0.01" min="0.01" required />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="date">Fecha</Label>
        <Input id="date" name="date" type="date" defaultValue={defaultDate} required />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="note">Nota (opcional)</Label>
        <Input id="note" name="note" maxLength={200} placeholder="Quincena" />
      </div>
      {state.error ? (
        <p role="alert" className="text-sm text-destructive sm:col-span-2 lg:col-span-4">
          {state.error}
        </p>
      ) : null}
      <Button type="submit" disabled={isPending} className="w-fit sm:col-span-2 lg:col-span-4" size="lg">
        {isPending ? "Guardando..." : "Registrar"}
      </Button>
    </form>
  );
}
