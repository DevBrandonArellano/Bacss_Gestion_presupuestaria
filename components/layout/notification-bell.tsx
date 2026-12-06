import Link from "next/link";
import { Bell } from "lucide-react";

/** Campana de la barra superior: enlaza a la bandeja y muestra cuántas hay sin leer. */
export function NotificationBell({ unreadCount }: { unreadCount: number }) {
  const label = unreadCount === 0 ? "Notificaciones" : `Notificaciones (${unreadCount} sin leer)`;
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
