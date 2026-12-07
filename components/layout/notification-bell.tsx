import Link from "next/link";
import { Bell } from "lucide-react";
import { getI18n } from "@/lib/i18n/server";
import { plural } from "@/lib/i18n/translate";

/** Campana de la barra superior: enlaza a la bandeja y muestra cuántas hay sin leer. */
export async function NotificationBell({ unreadCount }: { unreadCount: number }) {
  const { locale, d } = await getI18n();
  const label = unreadCount === 0 ? d.shell.bell.none : plural(locale, d.shell.bell.unread, unreadCount);
  return (
    <Link
      href="/notificaciones"
      aria-label={label}
      title={label}
      className="relative inline-flex size-11 shrink-0 items-center justify-center rounded-full neu-raised-sm transition-shadow hover:neu-inset-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
    >
      <Bell className="size-5" aria-hidden />
      {unreadCount > 0 ? (
        <span
          data-testid="unread-count"
          aria-hidden
          className="absolute -top-1 -right-1 inline-flex min-w-5 items-center justify-center rounded-full px-1.5 text-[11px] leading-5 font-extrabold text-primary-foreground neu-accent"
        >
          {unreadCount > 99 ? "99+" : unreadCount}
        </span>
      ) : null}
    </Link>
  );
}
