"use client";

import { useRef } from "react";
import { Building2 } from "lucide-react";
import { useI18n } from "@/components/i18n/i18n-provider";
import { NativeSelect } from "@/components/ui/native-select";
import { switchOrganizationAction } from "@/lib/data/organizations/actions";

export interface OrganizationSwitcherOption {
  organizationId: string;
  name: string;
  type: "PERSONAL" | "BUSINESS";
}

/** Organización activa; con más de una, un selector que cambia al elegir (la membresía se valida en el servidor). */
export function OrganizationSwitcher({ organizations, activeId }: { organizations: OrganizationSwitcherOption[]; activeId: string }) {
  const formRef = useRef<HTMLFormElement>(null);
  const { d } = useI18n();
  const active = organizations.find((o) => o.organizationId === activeId);

  if (organizations.length < 2) {
    return (
      <span className="hidden items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold neu-raised-sm sm:inline-flex" data-testid="active-organization">
        <Building2 aria-hidden className="size-4 text-primary" />
        {active?.name ?? "Personal"}
      </span>
    );
  }

  return (
    <form ref={formRef} action={switchOrganizationAction} className="flex min-w-0 items-center">
      <label htmlFor="organizationId" className="sr-only">
        {d.shell.organization.label}
      </label>
      <NativeSelect
        id="organizationId"
        name="organizationId"
        defaultValue={activeId}
        onChange={() => formRef.current?.requestSubmit()}
        className="h-10 w-full rounded-full sm:w-auto sm:max-w-56"
        data-testid="organization-switcher"
      >
        {organizations.map((o) => (
          <option key={o.organizationId} value={o.organizationId}>
            {o.type === "BUSINESS" ? `🏢 ${o.name}` : o.name}
          </option>
        ))}
      </NativeSelect>
      <noscript>
        <button type="submit">{d.shell.organization.switch}</button>
      </noscript>
    </form>
  );
}
