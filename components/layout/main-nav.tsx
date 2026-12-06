"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ArrowDownCircle,
  ArrowUpCircle,
  Building2,
  ClipboardList,
  FileBarChart,
  FileUp,
  FlaskConical,
  LayoutDashboard,
  PiggyBank,
  Repeat,
  Tags,
  Target,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";

const LINKS: { href: string; label: string; icon: LucideIcon }[] = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/presupuestos", label: "Presupuestos", icon: PiggyBank },
  { href: "/categorias", label: "Categorías", icon: Tags },
  { href: "/gastos", label: "Gastos", icon: ArrowUpCircle },
  { href: "/ingresos", label: "Ingresos", icon: ArrowDownCircle },
  { href: "/cuentas", label: "Cuentas", icon: Wallet },
  { href: "/recurrentes", label: "Recurrentes", icon: Repeat },
  { href: "/importar", label: "Importar", icon: FileUp },
  { href: "/escenarios", label: "Escenarios", icon: FlaskConical },
  { href: "/reportes", label: "Reportes", icon: FileBarChart },
  { href: "/organizacion", label: "Organización", icon: Building2 },
  { href: "/metas", label: "Metas", icon: Target },
];

/** Solo para roles con permiso `audit:read` (la página lo vuelve a comprobar). */
const AUDIT_LINK = { href: "/auditoria", label: "Auditoría", icon: ClipboardList };

function isActive(pathname: string, href: string): boolean {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
}

/**
 * Un solo <nav> para todos los tamaños (el E2E busca `getByRole("navigation")`
 * y exige que sea único): columna en la barra lateral desde `lg`, fila con
 * scroll horizontal en pantallas chicas.
 */
export function MainNav({ canSeeAudit = false }: { canSeeAudit?: boolean }) {
  const pathname = usePathname();
  const links = canSeeAudit ? [...LINKS, AUDIT_LINK] : LINKS;

  return (
    <nav
      aria-label="Navegación principal"
      className="flex gap-3 overflow-x-auto px-4 py-2 [scrollbar-width:none] lg:flex-col lg:gap-2.5 lg:overflow-visible lg:px-0 lg:py-0 [&::-webkit-scrollbar]:hidden"
    >
      {links.map(({ href, label, icon: Icon }) => {
        const active = isActive(pathname, href);
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "group flex shrink-0 items-center gap-3 rounded-2xl px-3.5 py-2.5 text-sm font-semibold transition-all duration-200 outline-none focus-visible:ring-2 focus-visible:ring-ring/60",
              active
                ? "text-primary neu-inset-sm"
                : "text-muted-foreground hover:text-foreground hover:neu-raised-sm",
            )}
          >
            <span
              aria-hidden
              className={cn(
                "inline-flex size-8 items-center justify-center rounded-xl transition-all",
                active ? "neu-accent text-primary-foreground" : "bg-background neu-raised-xs group-hover:text-primary",
              )}
            >
              <Icon className="size-4" />
            </span>
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
