"use client";

import { useActionState, useState } from "react";
import { Button } from "@/components/ui/button";
import { applyReallocationAction, type ApplyReallocationState } from "@/lib/data/recommendations/actions";

interface ApplyReallocationButtonProps {
  fromAllocationId: string;
  toAllocationId: string;
  amountCents: number;
  amountLabel: string;
}

export function ApplyReallocationButton({
  fromAllocationId,
  toAllocationId,
  amountCents,
  amountLabel,
}: ApplyReallocationButtonProps) {
  const [state, formAction, isPending] = useActionState<ApplyReallocationState, FormData>(applyReallocationAction, {});
  const [confirming, setConfirming] = useState(false);

  if (state.success) {
    return (
      <p className="text-xs font-medium" style={{ color: "var(--color-status-good)" }}>
        Redistribución aplicada.
      </p>
    );
  }

  if (!confirming) {
    return (
      <Button type="button" size="xs" variant="outline" onClick={() => setConfirming(true)}>
        Aplicar redistribución
      </Button>
    );
  }

  return (
    <form action={formAction} className="flex flex-col items-start gap-1.5">
      <input type="hidden" name="fromAllocationId" value={fromAllocationId} />
      <input type="hidden" name="toAllocationId" value={toAllocationId} />
      <input type="hidden" name="amountCents" value={amountCents} />
      <p className="text-xs text-muted-foreground">
        ¿Confirmas mover {amountLabel} entre estas categorías? Es una sugerencia del sistema — no se mueve nada sin tu
        confirmación.
      </p>
      <div className="flex gap-2">
        <Button type="submit" size="xs" disabled={isPending}>
          {isPending ? "Aplicando…" : "Confirmar"}
        </Button>
        <Button type="button" size="xs" variant="ghost" onClick={() => setConfirming(false)} disabled={isPending}>
          Cancelar
        </Button>
      </div>
      {state.error ? <span className="text-xs text-destructive">{state.error}</span> : null}
    </form>
  );
}
