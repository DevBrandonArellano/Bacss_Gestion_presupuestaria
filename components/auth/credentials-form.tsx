"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { AuthActionState } from "@/lib/data/auth/actions";

interface CredentialsFormProps {
  action: (prevState: AuthActionState, formData: FormData) => Promise<AuthActionState>;
  submitLabel: string;
  pendingLabel: string;
}

export function CredentialsForm({ action, submitLabel, pendingLabel }: CredentialsFormProps) {
  const [state, formAction, isPending] = useActionState<AuthActionState, FormData>(action, {});

  if (state.pending) {
    return (
      <p className="w-full max-w-sm rounded-lg border border-border p-4 text-sm text-muted-foreground">
        Te enviamos un correo para confirmar tu cuenta. Revisa tu bandeja de entrada (y spam) y
        sigue el enlace para poder iniciar sesión.
      </p>
    );
  }

  return (
    <form action={formAction} className="flex w-full max-w-sm flex-col gap-4">
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="email">Email</Label>
        <Input id="email" name="email" type="email" autoComplete="email" required />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="password">Contraseña</Label>
        <Input id="password" name="password" type="password" autoComplete="current-password" required />
      </div>
      {state.error ? <p className="text-sm text-destructive">{state.error}</p> : null}
      <Button type="submit" disabled={isPending}>
        {isPending ? pendingLabel : submitLabel}
      </Button>
    </form>
  );
}
