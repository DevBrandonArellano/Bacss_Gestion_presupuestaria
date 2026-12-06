"use client";

import { useActionState, useState } from "react";
import { Check, Copy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { ROLE_LABELS, type Role } from "@/lib/core/permissions";
import { inviteMemberAction, type InviteState } from "@/lib/data/organizations/actions";

const initialState: InviteState = {};

export function InviteForm({ roles }: { roles: Role[] }) {
  const [state, formAction, isPending] = useActionState(inviteMemberAction, initialState);
  const [copied, setCopied] = useState(false);

  return (
    <div className="flex flex-col gap-4">
      <form action={formAction} className="grid grid-cols-1 gap-4 sm:grid-cols-[1fr_12rem_auto] sm:items-end">
        <div className="flex flex-col gap-2">
          <Label htmlFor="inviteEmail">Email</Label>
          <Input id="inviteEmail" name="email" type="email" placeholder="persona@empresa.com" required />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="inviteRole">Rol</Label>
          <NativeSelect id="inviteRole" name="role" defaultValue="EMPLOYEE">
            {roles.map((role) => (
              <option key={role} value={role}>
                {ROLE_LABELS[role]}
              </option>
            ))}
          </NativeSelect>
        </div>
        <Button type="submit" size="lg" disabled={isPending}>
          {isPending ? "Invitando..." : "Invitar"}
        </Button>
        {state.error ? <p className="text-sm text-destructive sm:col-span-3">{state.error}</p> : null}
      </form>
      {state.success && state.link ? (
        <div role="status" className="flex flex-col gap-2 rounded-2xl p-4 text-sm neu-inset-sm">
          <p>
            {state.emailSent ? `Le enviamos la invitación a ${state.email}.` : `No pudimos enviar el correo a ${state.email}.`} También puedes
            compartir este enlace (solo funciona con esa cuenta y se muestra una sola vez):
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <code className="min-w-0 flex-1 break-all rounded-xl px-3 py-2 text-xs neu-inset-sm" data-testid="invitation-link">
              {state.link}
            </code>
            <Button
              type="button"
              variant="outline"
              onClick={async () => {
                await navigator.clipboard.writeText(state.link!);
                setCopied(true);
              }}
            >
              {copied ? <Check aria-hidden /> : <Copy aria-hidden />} {copied ? "Copiado" : "Copiar"}
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
