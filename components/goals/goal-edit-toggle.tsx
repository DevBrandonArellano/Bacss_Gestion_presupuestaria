"use client";

import { useState } from "react";
import { Pencil } from "lucide-react";
import { GoalForm, type GoalFormValues } from "@/components/goals/goal-form";
import { Button } from "@/components/ui/button";
import { EditableItemProvider } from "@/components/ui/editable-item";

/** Botón "Editar meta" que despliega el formulario en el lugar. */
export function GoalEditToggle({ goal }: { goal: GoalFormValues }) {
  const [open, setOpen] = useState(false);

  if (!open) {
    return (
      <Button type="button" variant="outline" size="sm" onClick={() => setOpen(true)}>
        <Pencil aria-hidden /> Editar meta
      </Button>
    );
  }

  return (
    <EditableItemProvider value={{ close: () => setOpen(false) }}>
      <div className="flex w-full flex-col gap-2 rounded-2xl p-4 neu-inset-sm">
        <GoalForm goal={goal} />
        <Button type="button" size="sm" variant="ghost" className="w-fit" onClick={() => setOpen(false)}>
          Cancelar edición
        </Button>
      </div>
    </EditableItemProvider>
  );
}
