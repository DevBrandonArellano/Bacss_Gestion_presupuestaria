"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { acceptInvitationAction, type ActionState } from "@/lib/data/organizations/actions";
import { useI18n } from "@/components/i18n/i18n-provider";

const initialState: ActionState = {};

export function AcceptInvitationButton({ token }: { token: string }) {
  const [state, formAction, isPending] = useActionState(acceptInvitationAction, initialState);
  const { d } = useI18n();
  return (
    <form action={formAction} className="flex flex-col gap-2">
      <input type="hidden" name="token" value={token} />
      <Button type="submit" size="lg" className="w-fit" disabled={isPending}>
        {isPending ? d.organizations.invitation.joining : d.organizations.invitation.accept}
      </Button>
      {state.error ? (
        <p role="alert" className="text-sm text-destructive">
          {state.error}
        </p>
      ) : null}
    </form>
  );
}
