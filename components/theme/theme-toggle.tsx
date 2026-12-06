"use client";

import { Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import { Button } from "@/components/ui/button";

export function ThemeToggle() {
  // `resolvedTheme` es undefined hasta que next-themes lee localStorage /
  // prefers-color-scheme del lado del cliente — coincide con el server (que
  // tampoco lo conoce) en el primer render, así que no hace falta un estado
  // "mounted" propio para evitar el mismatch de hidratación.
  const { resolvedTheme, setTheme } = useTheme();

  return (
    <Button
      type="button"
      variant="outline"
      size="icon-lg"
      aria-label="Cambiar tema"
      onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
    >
      {resolvedTheme === "dark" ? <Sun /> : <Moon />}
    </Button>
  );
}
