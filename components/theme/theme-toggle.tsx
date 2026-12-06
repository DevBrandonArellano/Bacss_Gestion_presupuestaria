"use client";

import { Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import { Button } from "@/components/ui/button";

export function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();

  // El ícono se elige por CSS (`dark:` lo pone next-themes en <html> antes de
  // hidratar), no por `resolvedTheme`: next-themes lo resuelve ya en el primer
  // render del cliente y el servidor no lo conoce, así que elegirlo en JS
  // rompe la hidratación cuando el tema guardado es oscuro.
  return (
    <Button
      type="button"
      variant="outline"
      size="icon-lg"
      aria-label="Cambiar tema"
      onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
    >
      <Sun className="hidden dark:block" aria-hidden />
      <Moon className="dark:hidden" aria-hidden />
    </Button>
  );
}
