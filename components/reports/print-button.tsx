"use client";

import { Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/components/i18n/i18n-provider";

/** Abre el diálogo de impresión: desde ahí se guarda como PDF (la vista tiene estilos `@media print`). */
export function PrintButton() {
  const { d } = useI18n();
  return (
    <Button type="button" variant="outline" size="lg" onClick={() => window.print()}>
      <Printer aria-hidden /> {d.reports.print}
    </Button>
  );
}
