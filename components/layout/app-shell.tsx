import type * as React from "react";
import { LogOut, Sparkles } from "lucide-react";
import { MainNav } from "@/components/layout/main-nav";
import { NotificationBell } from "@/components/layout/notification-bell";
import { OrganizationSwitcher, type OrganizationSwitcherOption } from "@/components/layout/organization-switcher";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { Button } from "@/components/ui/button";
import { signOut } from "@/lib/data/auth/actions";

function Brand() {
  return (
    <div className="flex items-center gap-3">
      <span
        aria-hidden
        className="inline-flex size-11 items-center justify-center rounded-2xl text-primary-foreground neu-accent"
      >
        <Sparkles className="size-5" />
      </span>
      <div className="flex flex-col leading-tight">
        <span className="text-sm font-extrabold tracking-tight">Gestión</span>
        <span className="text-xs font-medium text-muted-foreground">Presupuestaria</span>
      </div>
    </div>
  );
}

function initials(email: string): string {
  return email.slice(0, 2).toUpperCase();
}

/** Marco de la app autenticada: barra lateral neumórfica + barra superior. */
export function AppShell({
  email,
  unreadCount,
  organizations,
  activeOrganizationId,
  canSeeAudit,
  children,
}: {
  email: string;
  unreadCount: number;
  organizations: OrganizationSwitcherOption[];
  activeOrganizationId: string;
  canSeeAudit: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen flex-col lg:flex-row">
      <aside className="z-10 flex flex-col gap-4 pt-4 print:hidden lg:sticky lg:top-0 lg:h-screen lg:w-64 lg:shrink-0 lg:gap-8 lg:px-5 lg:py-7">
        <div className="flex items-center justify-between px-4 lg:px-1">
          <Brand />
          <div className="lg:hidden">
            <ThemeToggle />
          </div>
        </div>
        <MainNav canSeeAudit={canSeeAudit} />
        <p className="mt-auto hidden rounded-2xl p-4 text-xs leading-relaxed text-muted-foreground neu-inset-sm lg:block">
          Las recomendaciones nunca mueven dinero sin tu confirmación.
        </p>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center justify-end gap-3 px-4 pt-2 sm:px-8 lg:pt-7 print:hidden">
          <div className="mr-auto">
            <OrganizationSwitcher organizations={organizations} activeId={activeOrganizationId} />
          </div>
          <NotificationBell unreadCount={unreadCount} />
          <div className="flex min-w-0 items-center gap-3 rounded-full py-1.5 pr-4 pl-1.5 neu-raised-sm">
            <span
              aria-hidden
              className="inline-flex size-8 shrink-0 items-center justify-center rounded-full text-xs font-bold text-primary neu-inset-sm"
            >
              {initials(email)}
            </span>
            <span className="truncate text-sm font-medium">{email}</span>
          </div>
          <div className="hidden lg:block">
            <ThemeToggle />
          </div>
          <form action={signOut}>
            <Button type="submit" variant="outline" size="lg" className="rounded-full px-3 sm:px-5">
              <LogOut aria-hidden />
              <span className="sr-only sm:not-sr-only">Cerrar sesión</span>
            </Button>
          </form>
        </header>
        <main className="flex-1">{children}</main>
      </div>
    </div>
  );
}
