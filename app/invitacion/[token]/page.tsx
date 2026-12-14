import Link from "next/link";
import { redirect } from "next/navigation";
import { MailOpen } from "lucide-react";
import { AcceptInvitationButton } from "@/components/organizations/accept-invitation-button";
import { PageContainer } from "@/components/layout/page-container";
import { PageHeader } from "@/components/layout/page-header";
import { Card } from "@/components/ui/card";
import { getCurrentUserContext } from "@/lib/data/auth/get-current-user-context";
import { organizationRepository } from "@/lib/data/repositories/organization-repository";
import { getI18n } from "@/lib/i18n/server";
import { rich } from "@/components/i18n/rich";

export default async function InvitationPage({ params }: PageProps<"/invitacion/[token]">) {
  const { token } = await params;
  const context = await getCurrentUserContext();
  if (!context) redirect(`/login?next=${encodeURIComponent(`/invitacion/${token}`)}`);
  const invitation = await organizationRepository.previewInvitation(decodeURIComponent(token));
  const { d } = await getI18n();
  const t = d.organizations.invitation;

  return (
    <PageContainer>
      <PageHeader title={t.title} icon={<MailOpen />} />
      <Card className="flex flex-col gap-4">
        {!invitation ? (
          <p>{t.invalid}</p>
        ) : invitation.status !== "PENDING" ? (
          <p>{t.status[invitation.status]}</p>
        ) : invitation.email !== context.email.toLowerCase() ? (
          <p>
            {rich(t.otherAccount, { invited: <strong>{invitation.email}</strong>, current: <strong>{context.email}</strong> })}
          </p>
        ) : (
          <>
            <p className="text-lg">
              {rich(t.invitedTo, {
                org: <strong>{invitation.organizationName}</strong>,
                role: <strong>{d.common.roles[invitation.role]}</strong>,
              })}
            </p>
            <AcceptInvitationButton token={decodeURIComponent(token)} />
          </>
        )}
        <Link href="/" className="text-sm font-semibold text-primary underline-offset-4 hover:underline">
          {t.home}
        </Link>
      </Card>
    </PageContainer>
  );
}
