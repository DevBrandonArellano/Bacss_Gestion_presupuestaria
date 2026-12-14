import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, BellRing } from "lucide-react";
import { PageContainer } from "@/components/layout/page-container";
import { PageHeader } from "@/components/layout/page-header";
import { PreferencesForm } from "@/components/notifications/preferences-form";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getCurrentUserContext } from "@/lib/data/auth/get-current-user-context";
import { notificationRepository } from "@/lib/data/repositories/notification-repository";
import { withOrgContext } from "@/lib/data/with-org-context";
import { getI18n } from "@/lib/i18n/server";

export default async function NotificationSettingsPage() {
  const context = await getCurrentUserContext();
  if (!context) redirect("/login");

  const { d } = await getI18n();
  const t = d.notifications.settings;
  const matrix = await withOrgContext(context.organizationId, (tx) =>
    notificationRepository.getPreferences(tx, context.userId),
  );

  return (
    <PageContainer>
      <Link
        href="/notificaciones"
        className="flex w-fit items-center gap-1.5 text-sm font-semibold text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" aria-hidden /> {d.notifications.title}
      </Link>
      <PageHeader
        title={t.title}
        description={t.description}
        icon={<BellRing />}
      />
      <Card>
        <CardHeader>
          <div className="flex flex-col gap-0.5">
            <CardTitle>{t.cardTitle}</CardTitle>
            <CardDescription>
              {t.cardDescription}
            </CardDescription>
          </div>
        </CardHeader>
        <PreferencesForm matrix={matrix} />
      </Card>
    </PageContainer>
  );
}
