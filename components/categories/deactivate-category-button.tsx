"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { deactivateCategoryAction } from "@/lib/data/categories/actions";

export function DeactivateCategoryButton({ categoryId }: { categoryId: string }) {
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function handleClick(force: boolean) {
    startTransition(async () => {
      const result = await deactivateCategoryAction(categoryId, force);
      if (result.error) {
        setError(result.error);
      } else {
        setError(null);
      }
    });
  }

  function onClick() {
    if (error) {
      // Ya se le avisó que tiene gastos asociados; esta segunda pulsación confirma.
      const confirmed = window.confirm(
        "Esta categoría tiene gastos asociados. ¿Desactivarla de todas formas? Los gastos existentes no se eliminan.",
      );
      if (confirmed) handleClick(true);
      return;
    }
    handleClick(false);
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <Button type="button" size="xs" variant="ghost" onClick={onClick} disabled={isPending}>
        {isPending ? "..." : "Desactivar"}
      </Button>
      {error ? <span className="text-xs text-destructive">{error}</span> : null}
    </div>
  );
}
