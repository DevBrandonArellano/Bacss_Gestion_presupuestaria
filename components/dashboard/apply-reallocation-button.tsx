"use client";

import { useActionState, useState } from "react";
import { ArrowRightLeft } from "lucide-react";
import { useReallocationFeedback } from "@/components/dashboard/reallocation-feedback";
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
  const { notifyApplied } = useReallocationFeedback();
  const [state, formAction, isPending] = useActionState<ApplyReallocationState, FormData>(async (prev, formData) => {
    const result = await applyReallocationAction(prev, formData);
    // Se avisa al panel (que sobrevive a la revalidación) antes de que este
    // ítem pueda desmontarse por el recálculo de recomendaciones (H18).
    if (result.success) notifyApplied(amountLabel);
    return result;
  }, {});
  const [confirming, setConfirming] = useState(false);

  // Si la sugerencia sigue existiendo tras aplicar, el aviso ya está en el panel.
  if (state.success) return null;

  if (!confirming) {
    return (
      <Button type="button" size="sm" variant="outline" onClick={() => setConfirming(true)}>
        <ArrowRightLeft aria-hidden />
        Aplicar redistribución
      </Button>
    );
  }

  return (
    <form action={formAction} className="flex flex-col items-start gap-2.5 rounded-2xl p-3.5 neu-inset-sm">
      <input type="hidden" name="fromAllocationId" value={fromAllocationId} />
      <input type="hidden" name="toAllocationId" value={toAllocationId} />
      <input type="hidden" name="amountCents" value={amountCents} />
      <p className="text-xs text-muted-foreground">
        ¿Confirmas mover {amountLabel} entre estas categorías? Es una sugerencia del sistema — no se mueve nada sin tu
        confirmación.
      </p>
      <div className="flex gap-2">
        <Button type="submit" size="sm" disabled={isPending}>
          {isPending ? "Aplicando…" : "Confirmar"}
        </Button>
        <Button type="button" size="sm" variant="ghost" onClick={() => setConfirming(false)} disabled={isPending}>
          Cancelar
        </Button>
      </div>
      {state.error ? <span className="text-xs text-destructive">{state.error}</span> : null}
    </form>
  );
}
