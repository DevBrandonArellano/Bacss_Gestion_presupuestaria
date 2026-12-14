import Link from "next/link";
import { redirect } from "next/navigation";
import { AlertOctagon, AlertTriangle, Archive, Bell, CheckCheck, Info, Lightbulb, Settings2 } from "lucide-react";
import { PageContainer } from "@/components/layout/page-container";
import { PageHeader } from "@/components/layout/page-header";
import { Card } from "@/components/ui/card";
import { ConfirmActionButton } from "@/components/ui/confirm-action-button";
import { EmptyState } from "@/components/ui/empty-state";
import { IconBubble } from "@/components/ui/icon-bubble";
import { getCurrentUserContext } from "@/lib/data/auth/get-current-user-context";
import {
  archiveNotificationAction,
  markAllNotificationsReadAction,
  markNotificationReadAction,
} from "@/lib/data/notifications/actions";
import { notificationRepository } from "@/lib/data/repositories/notification-repository";
import { withOrgContext } from "@/lib/data/with-org-context";
import { cn } from "@/lib/utils";
import { getI18n } from "@/lib/i18n/server";
import { interpolate } from "@/lib/i18n/translate";
import { notificationTexts } from "@/lib/i18n/notifications";

const TYPE_META = {
  CRITICAL: { icon: <AlertOctagon />, color: "var(--color-status-critical)" },
  WARNING: { icon: <AlertTriangle />, color: "var(--color-status-warning)" },
  INFO: { icon: <Info />, color: "var(--color-primary)" },
  RECOMMENDATION: { icon: <Lightbulb />, color: "var(--color-status-good)" },
} as const;

export default async function NotificationsPage(props: PageProps<"/notificaciones">) {
  const context = await getCurrentUserContext();
  if (!context) redirect("/login");

  const { ver } = await props.searchParams;
  const showArchived = ver === "archivadas";
  const [notifications, unread] = await withOrgContext(context.organizationId, async (tx) => [
    await notificationRepository.listForUser(tx, context.userId, { archived: showArchived }),
    await notificationRepository.unreadCount(tx, context.userId),
  ] as const);
  const now = new Date();
  const i18n = await getI18n();
  const { d, f } = i18n;
  const t = d.notifications;

  return (
    <PageContainer>
      <PageHeader
        title={t.title}
        description={t.description}
        icon={<Bell />}
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <nav aria-label={t.filter} className="flex gap-2 rounded-full p-1.5 neu-inset-sm">
          {[
            { href: "/notificaciones", label: unread > 0 ? interpolate(t.inboxUnread, { count: unread }) : t.inbox, active: !showArchived },
            { href: "/notificaciones?ver=archivadas", label: t.archived, active: showArchived },
          ].map((tab) => (
            <Link
              key={tab.href}
              href={tab.href}
              aria-current={tab.active ? "page" : undefined}
              className={cn(
                "rounded-full px-4 py-1.5 text-sm font-semibold transition-shadow",
                tab.active ? "text-primary neu-raised-sm" : "text-muted-foreground hover:text-foreground",
              )}
            >
              {tab.label}
            </Link>
          ))}
        </nav>
        <div className="flex flex-wrap items-center gap-2">
          {!showArchived && unread > 0 ? (
            <ConfirmActionButton action={markAllNotificationsReadAction} id="all">
              <CheckCheck aria-hidden /> {t.markAll}
            </ConfirmActionButton>
          ) : null}
          <Link
            href="/ajustes/notificaciones"
            className="inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-semibold neu-raised-sm hover:text-primary"
          >
            <Settings2 className="size-4" aria-hidden /> {t.preferences}
          </Link>
        </div>
      </div>

      {notifications.length === 0 ? (
        <EmptyState icon={<Bell />}>
          {showArchived ? t.emptyArchived : t.empty}
        </EmptyState>
      ) : (
        <Card>
          <ul className="flex flex-col gap-2" aria-label={t.list}>
            {notifications.map((notification) => {
              const meta = TYPE_META[notification.type];
              const isUnread = notification.status === "UNREAD";
              const text = notificationTexts(i18n, notification);
              return (
                <li
                  key={notification.id}
                  className={cn("flex flex-col gap-3 rounded-2xl p-3 sm:flex-row sm:items-start", isUnread && "neu-inset-sm")}
                >
                  <div className="flex min-w-0 flex-1 items-start gap-3">
                    <IconBubble size="sm" color={meta.color}>
                      {meta.icon}
                    </IconBubble>
                    <div className="flex min-w-0 flex-col gap-0.5">
                      <p className="flex items-center gap-2 font-bold">
                        {isUnread ? (
                          <span className="size-2 shrink-0 rounded-full bg-primary" aria-label={t.unread} role="img" />
                        ) : null}
                        <span className="min-w-0">{text.title}</span>
                      </p>
                      <p className="text-sm text-muted-foreground">{text.body}</p>
                      <p className="text-xs text-muted-foreground">
                        {t.types[notification.type]} · {f.relative(notification.createdAt, now)}
                      </p>
                    </div>
                  </div>
                  {showArchived ? null : (
                    <div className="flex flex-wrap gap-2 sm:shrink-0 sm:pt-1">
                      {isUnread ? (
                        <ConfirmActionButton action={markNotificationReadAction} id={notification.id} variant="ghost">
                          <CheckCheck aria-hidden /> {t.markRead}
                        </ConfirmActionButton>
                      ) : null}
                      <ConfirmActionButton action={archiveNotificationAction} id={notification.id} variant="ghost">
                        <Archive aria-hidden /> {t.archive}
                      </ConfirmActionButton>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </Card>
      )}
    </PageContainer>
  );
}
