"use client";

import { useActionState, useState } from "react";
import { Check, Copy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { type Role } from "@/lib/core/permissions";
import { inviteMemberAction, type InviteState } from "@/lib/data/organizations/actions";
import { useI18n } from "@/components/i18n/i18n-provider";
import { interpolate } from "@/lib/i18n/translate";

const initialState: InviteState = {};

export function InviteForm({ roles }: { roles: Role[] }) {
  const [state, formAction, isPending] = useActionState(inviteMemberAction, initialState);
  const [copied, setCopied] = useState(false);
  const { d } = useI18n();
  const t = d.organizations.inviteForm;

  return (
    <div className="flex flex-col gap-4">
      <form action={formAction} className="grid grid-cols-1 gap-4 sm:grid-cols-[1fr_12rem_auto] sm:items-end">
        <div className="flex flex-col gap-2">
          <Label htmlFor="inviteEmail">{t.email}</Label>
          <Input id="inviteEmail" name="email" type="email" placeholder={t.emailPlaceholder} required />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="inviteRole">{t.role}</Label>
          <NativeSelect id="inviteRole" name="role" defaultValue="EMPLOYEE">
            {roles.map((role) => (
              <option key={role} value={role}>
                {d.common.roles[role]}
              </option>
            ))}
          </NativeSelect>
        </div>
        <Button type="submit" size="lg" disabled={isPending}>
          {isPending ? t.inviting : d.organizations.invite}
        </Button>
        {state.error ? <p className="text-sm text-destructive sm:col-span-3">{state.error}</p> : null}
      </form>
      {state.success && state.link ? (
        <div role="status" className="flex flex-col gap-2 rounded-2xl p-4 text-sm neu-inset-sm">
          <p>
            {interpolate(state.emailSent ? t.sent : t.notSent, { email: state.email ?? "" })} {t.share}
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
              {copied ? <Check aria-hidden /> : <Copy aria-hidden />} {copied ? t.copied : t.copy}
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
