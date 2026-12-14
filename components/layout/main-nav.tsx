"use client";

import { useEffect, useRef, useState } from "react";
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
import { useI18n } from "@/components/i18n/i18n-provider";
import type { Dictionary } from "@/lib/i18n/dictionary";
import { cn } from "@/lib/utils";

type NavKey = Exclude<keyof Dictionary["shell"]["nav"], "label">;

const LINKS: { href: string; key: NavKey; icon: LucideIcon }[] = [
  { href: "/", key: "dashboard", icon: LayoutDashboard },
  { href: "/presupuestos", key: "budgets", icon: PiggyBank },
  { href: "/categorias", key: "categories", icon: Tags },
  { href: "/gastos", key: "expenses", icon: ArrowUpCircle },
  { href: "/ingresos", key: "incomes", icon: ArrowDownCircle },
  { href: "/cuentas", key: "accounts", icon: Wallet },
  { href: "/recurrentes", key: "recurring", icon: Repeat },
  { href: "/importar", key: "import", icon: FileUp },
  { href: "/escenarios", key: "scenarios", icon: FlaskConical },
  { href: "/reportes", key: "reports", icon: FileBarChart },
  { href: "/organizacion", key: "organization", icon: Building2 },
  { href: "/metas", key: "goals", icon: Target },
];

/** Solo para roles con permiso `audit:read` (la página lo vuelve a comprobar). */
const AUDIT_LINK = { href: "/auditoria", key: "audit" as const, icon: ClipboardList };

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
  const { d } = useI18n();
  const links = canSeeAudit ? [...LINKS, AUDIT_LINK] : LINKS;
  const navRef = useRef<HTMLElement>(null);

  // Bordes con más enlaces fuera de la vista: se difuminan en vez de mostrar una barra de scroll.
  const [fade, setFade] = useState({ start: false, end: false });

  // La lista tiene scroll propio: la sección activa siempre queda a la vista.
  useEffect(() => {
    navRef.current?.querySelector('[aria-current="page"]')?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [pathname]);

  useEffect(() => {
    const nav = navRef.current;
    if (!nav) return;
    const update = () => {
      const vertical = nav.scrollHeight > nav.clientHeight + 1;
      const [pos, size, view] = vertical
        ? [nav.scrollTop, nav.scrollHeight, nav.clientHeight]
        : [nav.scrollLeft, nav.scrollWidth, nav.clientWidth];
      setFade({ start: pos > 1, end: pos + view < size - 1 });
    };
    update();
    nav.addEventListener("scroll", update, { passive: true });
    const observer = new ResizeObserver(update);
    observer.observe(nav);
    return () => {
      nav.removeEventListener("scroll", update);
      observer.disconnect();
    };
  }, []);

  return (
    <nav
      aria-label={d.shell.nav.label}
      ref={navRef}
      data-fade-start={fade.start || undefined}
      data-fade-end={fade.end || undefined}
      className="nav-fade flex gap-3 overflow-x-auto px-4 py-2 sm:px-8 [scrollbar-width:none] lg:-mx-3 lg:min-h-0 lg:flex-1 lg:flex-col lg:gap-1.5 lg:overflow-x-hidden lg:overflow-y-auto lg:px-3 lg:py-2 [&::-webkit-scrollbar]:hidden"
    >
      {links.map(({ href, key, icon: Icon }) => {
        const label = d.shell.nav[key];
        const active = isActive(pathname, href);
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "group flex shrink-0 items-center gap-3 rounded-2xl px-3.5 py-2.5 text-sm lg:py-2 font-semibold transition-all duration-200 outline-none focus-visible:ring-2 focus-visible:ring-ring/60",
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
