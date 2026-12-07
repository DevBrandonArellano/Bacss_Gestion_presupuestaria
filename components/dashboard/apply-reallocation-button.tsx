"use client";

import { useActionState, useState } from "react";
import { ArrowRightLeft } from "lucide-react";
import { useReallocationFeedback } from "@/components/dashboard/reallocation-feedback";
import { Button } from "@/components/ui/button";
import { applyReallocationAction, type ApplyReallocationState } from "@/lib/data/recommendations/actions";
import { useI18n } from "@/components/i18n/i18n-provider";
import { interpolate } from "@/lib/i18n/translate";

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
  const { d } = useI18n();
  const t = d.insights.dashboard;

  // Si la sugerencia sigue existiendo tras aplicar, el aviso ya está en el panel.
  if (state.success) return null;

  if (!confirming) {
    return (
      <Button type="button" size="sm" variant="outline" onClick={() => setConfirming(true)}>
        <ArrowRightLeft aria-hidden />
        {t.apply}
      </Button>
    );
  }

  return (
    <form action={formAction} className="flex flex-col items-start gap-2.5 rounded-2xl p-3.5 neu-inset-sm">
      <input type="hidden" name="fromAllocationId" value={fromAllocationId} />
      <input type="hidden" name="toAllocationId" value={toAllocationId} />
      <input type="hidden" name="amountCents" value={amountCents} />
      <p className="text-xs text-muted-foreground">
        {interpolate(t.applyConfirm, { amount: amountLabel })}
      </p>
      <div className="flex gap-2">
        <Button type="submit" size="sm" disabled={isPending}>
          {isPending ? t.applying : t.confirm}
        </Button>
        <Button type="button" size="sm" variant="ghost" onClick={() => setConfirming(false)} disabled={isPending}>
          {d.common.cancel}
        </Button>
      </div>
      {state.error ? <span className="text-xs text-destructive">{state.error}</span> : null}
    </form>
  );
}
