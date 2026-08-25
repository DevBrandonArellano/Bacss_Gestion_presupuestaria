import Link from "next/link";
import { ThemeToggle } from "@/components/theme/theme-toggle";

const LINKS = [
  { href: "/", label: "Dashboard" },
  { href: "/presupuestos", label: "Presupuestos" },
  { href: "/categorias", label: "Categorías" },
  { href: "/gastos", label: "Gastos" },
  { href: "/ingresos", label: "Ingresos" },
  { href: "/cuentas", label: "Cuentas" },
];

export function MainNav() {
  return (
    <nav className="flex items-center justify-between gap-4 border-b border-border px-8 py-3 text-sm">
      <div className="flex items-center gap-4">
        {LINKS.map((link) => (
          <Link key={link.href} href={link.href} className="text-muted-foreground hover:text-foreground">
            {link.label}
          </Link>
        ))}
      </div>
      <ThemeToggle />
    </nav>
  );
}
