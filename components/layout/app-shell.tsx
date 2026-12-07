import type * as React from "react";
import { LogOut, Sparkles } from "lucide-react";
import { MainNav } from "@/components/layout/main-nav";
import { NotificationBell } from "@/components/layout/notification-bell";
import { OrganizationSwitcher, type OrganizationSwitcherOption } from "@/components/layout/organization-switcher";
import { LanguageSelect } from "@/components/i18n/language-select";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { Button } from "@/components/ui/button";
import { signOut } from "@/lib/data/auth/actions";
import { getI18n } from "@/lib/i18n/server";

async function Brand() {
  const { d } = await getI18n();
  return (
    <div className="flex min-w-0 items-center gap-2 sm:gap-3">
      <span
        aria-hidden
        className="inline-flex size-11 shrink-0 items-center justify-center rounded-2xl text-primary-foreground neu-accent"
      >
        <Sparkles className="size-5" />
      </span>
      {/* En pantallas de menos de 360 px solo queda el logo (el nombre sigue para lectores de pantalla). */}
      <div className="flex flex-col leading-tight max-[359px]:sr-only">
        <span className="text-sm font-extrabold tracking-tight">{d.shell.brand.top}</span>
        <span className="text-xs font-medium text-muted-foreground">{d.shell.brand.bottom}</span>
      </div>
    </div>
  );
}

function initials(email: string): string {
  return email.slice(0, 2).toUpperCase();
}

/** Marco de la app autenticada: barra lateral neumórfica + barra superior. */
export async function AppShell({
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
  const { d } = await getI18n();
  return (
    <div className="flex min-h-screen flex-col lg:flex-row">
      <aside className="z-10 flex flex-col gap-4 pt-4 print:hidden lg:sticky lg:top-0 lg:h-screen lg:w-64 lg:shrink-0 lg:gap-6 lg:px-5 lg:py-7">
        <div className="flex items-center justify-between gap-2 px-4 sm:px-8 lg:px-0">
          <Brand />
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2 lg:hidden">
            <LanguageSelect compact />
            <ThemeToggle />
          </div>
        </div>
        <MainNav canSeeAudit={canSeeAudit} />
        <p className="hidden shrink-0 rounded-2xl p-4 text-xs leading-relaxed text-muted-foreground neu-inset-sm lg:block">
          {d.shell.sidebarNote}
        </p>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center justify-end gap-3 px-4 pt-2 sm:px-8 lg:pt-7 print:hidden">
          <div className="mr-auto min-w-0 flex-1 sm:flex-none">
            <OrganizationSwitcher organizations={organizations} activeId={activeOrganizationId} />
          </div>
          <NotificationBell unreadCount={unreadCount} />
          <div title={email} className="flex min-w-0 items-center gap-3 rounded-full p-1.5 neu-raised-sm sm:pr-4">
            <span
              aria-hidden
              className="inline-flex size-8 shrink-0 items-center justify-center rounded-full text-xs font-bold text-primary neu-inset-sm"
            >
              {initials(email)}
            </span>
            <span className="sr-only truncate text-sm font-medium sm:not-sr-only">{email}</span>
          </div>
          <div className="hidden items-center gap-3 lg:flex">
            <LanguageSelect />
            <ThemeToggle />
          </div>
          <form action={signOut}>
            <Button type="submit" variant="outline" size="lg" className="shrink-0 rounded-full px-3 whitespace-nowrap xl:px-5">
              <LogOut aria-hidden />
              <span className="sr-only xl:not-sr-only">{d.shell.signOut}</span>
            </Button>
          </form>
        </header>
        <main className="flex-1">{children}</main>
      </div>
    </div>
  );
}
