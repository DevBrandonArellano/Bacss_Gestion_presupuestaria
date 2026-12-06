"use client";

import { useActionState } from "react";
import { Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { confirmOccurrenceAction, type ActionState } from "@/lib/data/recurring/actions";

const initialState: ActionState = {};

/** Confirmar un movimiento programado, pudiendo ajustar el monto (p. ej. una factura variable). */
export function ConfirmOccurrenceForm({ id, amount, label }: { id: string; amount: number; label: string }) {
  const [state, formAction, isPending] = useActionState(confirmOccurrenceAction, initialState);
  return (
    <form action={formAction} className="flex flex-col gap-1">
      <input type="hidden" name="id" value={id} />
      <div className="flex items-center gap-2">
        <Input
          name="amount"
          type="number"
          step="0.01"
          min="0.01"
          defaultValue={amount}
          aria-label={`Monto de ${label}`}
          className="w-28"
        />
        <Button type="submit" size="sm" disabled={isPending}>
          <Check aria-hidden /> {isPending ? "Confirmando..." : "Confirmar"}
        </Button>
      </div>
      {state.error ? (
        <p role="alert" className="text-sm text-destructive">
          {state.error}
        </p>
      ) : null}
    </form>
  );
}
