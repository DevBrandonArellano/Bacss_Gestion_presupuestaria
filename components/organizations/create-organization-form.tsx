"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createOrganizationAction, type ActionState } from "@/lib/data/organizations/actions";

const initialState: ActionState = {};

export function CreateOrganizationForm() {
  const [state, formAction, isPending] = useActionState(createOrganizationAction, initialState);
  return (
    <form action={formAction} className="grid grid-cols-1 gap-4 sm:grid-cols-[1fr_auto] sm:items-end">
      <div className="flex flex-col gap-2">
        <Label htmlFor="orgName">Nombre de la empresa</Label>
        <Input id="orgName" name="name" placeholder="Mi Empresa S.A." maxLength={80} required />
      </div>
      <Button type="submit" size="lg" disabled={isPending}>
        {isPending ? "Creando..." : "Crear empresa"}
      </Button>
      {state.error ? <p className="text-sm text-destructive sm:col-span-2">{state.error}</p> : null}
    </form>
  );
}
