import Link from "next/link";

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
    <nav className="flex items-center gap-4 border-b border-border px-8 py-3 text-sm">
      {LINKS.map((link) => (
        <Link key={link.href} href={link.href} className="text-muted-foreground hover:text-foreground">
          {link.label}
        </Link>
      ))}
    </nav>
  );
}
