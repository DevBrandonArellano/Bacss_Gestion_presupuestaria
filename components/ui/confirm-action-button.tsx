"use client";

import { useActionState, useState, type ReactNode } from "react";
import { useI18n } from "@/components/i18n/i18n-provider";
import { Button } from "@/components/ui/button";
import type { ActionState } from "@/lib/data/action-result";

interface ConfirmActionButtonProps {
  action: (prev: ActionState, formData: FormData) => Promise<ActionState>;
  /** Se envía como campo `id`. */
  id: string;
  children: ReactNode;
  /** Si viene, el primer clic solo muestra este texto y pide confirmar. */
  confirm?: string;
  confirmLabel?: string;
  variant?: "default" | "outline" | "ghost" | "destructive";
}

/** Botón que ejecuta una Server Action sobre un id, con confirmación opcional en dos pasos. */
export function ConfirmActionButton({
  action,
  id,
  children,
  confirm,
  confirmLabel,
  variant = "outline",
}: ConfirmActionButtonProps) {
  const [state, formAction, isPending] = useActionState(action, {});
  const [asking, setAsking] = useState(false);
  const { d } = useI18n();

  return (
    <form action={formAction} className="flex flex-col items-start gap-2">
      <input type="hidden" name="id" value={id} />
      {confirm && !asking ? (
        <Button type="button" variant={variant} size="sm" onClick={() => setAsking(true)}>
          {children}
        </Button>
      ) : confirm ? (
        <>
          <p className="max-w-prose text-sm text-muted-foreground">{confirm}</p>
          <div className="flex gap-2">
            <Button type="submit" size="sm" variant={variant === "destructive" ? "destructive" : "default"} disabled={isPending}>
              {isPending ? d.common.processing : (confirmLabel ?? d.common.yesContinue)}
            </Button>
            <Button type="button" size="sm" variant="ghost" onClick={() => setAsking(false)} disabled={isPending}>
              {d.common.cancel}
            </Button>
          </div>
        </>
      ) : (
        <Button type="submit" variant={variant} size="sm" disabled={isPending}>
          {isPending ? d.common.processing : children}
        </Button>
      )}
      {state.error ? (
        <p role="alert" className="max-w-prose text-sm text-destructive">
          {state.error}
        </p>
      ) : null}
    </form>
  );
}
