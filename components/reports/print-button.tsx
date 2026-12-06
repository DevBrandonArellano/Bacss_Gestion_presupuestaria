"use client";

import { Printer } from "lucide-react";
import { Button } from "@/components/ui/button";

/** Abre el diálogo de impresión: desde ahí se guarda como PDF (la vista tiene estilos `@media print`). */
export function PrintButton() {
  return (
    <Button type="button" variant="outline" size="lg" onClick={() => window.print()}>
      <Printer aria-hidden /> Imprimir o guardar PDF
    </Button>
  );
}
