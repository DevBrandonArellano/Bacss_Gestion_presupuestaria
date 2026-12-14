"use client";

import { useState } from "react";
import { Pencil } from "lucide-react";
import { AccountForm, type AccountFormValues } from "@/components/accounts/account-form";
import { Button } from "@/components/ui/button";
import { EditableItemProvider } from "@/components/ui/editable-item";
import { useI18n } from "@/components/i18n/i18n-provider";

/** Botón "Editar cuenta" que despliega el formulario en el lugar. */
export function AccountEditToggle({ account }: { account: AccountFormValues }) {
  const [open, setOpen] = useState(false);
  const { d } = useI18n();

  if (!open) {
    return (
      <Button type="button" variant="outline" size="sm" onClick={() => setOpen(true)}>
        <Pencil aria-hidden /> {d.accounts.form.edit}
      </Button>
    );
  }

  return (
    <EditableItemProvider value={{ close: () => setOpen(false) }}>
      <div className="flex w-full flex-col gap-2 rounded-2xl p-4 neu-inset-sm">
        <AccountForm account={account} />
        <Button type="button" size="sm" variant="ghost" className="w-fit" onClick={() => setOpen(false)}>
          {d.common.cancelEdit}
        </Button>
      </div>
    </EditableItemProvider>
  );
}
