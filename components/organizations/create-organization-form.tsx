"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createOrganizationAction, type ActionState } from "@/lib/data/organizations/actions";
import { useI18n } from "@/components/i18n/i18n-provider";

const initialState: ActionState = {};

export function CreateOrganizationForm() {
  const [state, formAction, isPending] = useActionState(createOrganizationAction, initialState);
  const t = useI18n().d.organizations.createForm;
  return (
    <form action={formAction} className="grid grid-cols-1 gap-4 sm:grid-cols-[1fr_auto] sm:items-end">
      <div className="flex flex-col gap-2">
        <Label htmlFor="orgName">{t.name}</Label>
        <Input id="orgName" name="name" placeholder={t.placeholder} maxLength={80} required />
      </div>
      <Button type="submit" size="lg" disabled={isPending}>
        {isPending ? t.creating : t.submit}
      </Button>
      {state.error ? <p className="text-sm text-destructive sm:col-span-2">{state.error}</p> : null}
    </form>
  );
}
