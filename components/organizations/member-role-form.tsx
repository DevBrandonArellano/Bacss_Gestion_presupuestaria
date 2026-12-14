"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/native-select";
import { type Role } from "@/lib/core/permissions";
import { changeMemberRoleAction, type ActionState } from "@/lib/data/organizations/actions";
import { useI18n } from "@/components/i18n/i18n-provider";
import { interpolate } from "@/lib/i18n/translate";

const initialState: ActionState = {};

export function MemberRoleForm({ userId, email, role, roles }: { userId: string; email: string; role: Role; roles: Role[] }) {
  const [state, formAction, isPending] = useActionState(changeMemberRoleAction, initialState);
  const { d } = useI18n();
  return (
    <form action={formAction} className="flex flex-wrap items-center gap-2">
      <input type="hidden" name="userId" value={userId} />
      <NativeSelect name="role" defaultValue={role} aria-label={interpolate(d.organizations.roleOf, { email })} className="h-9 w-40">
        {roles.map((r) => (
          <option key={r} value={r}>
            {d.common.roles[r]}
          </option>
        ))}
      </NativeSelect>
      <Button type="submit" variant="outline" disabled={isPending}>
        {isPending ? d.common.saving : d.organizations.changeRole}
      </Button>
      {state.error ? <p className="w-full text-xs text-destructive">{state.error}</p> : null}
    </form>
  );
}
