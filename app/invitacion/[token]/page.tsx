import Link from "next/link";
import { redirect } from "next/navigation";
import { MailOpen } from "lucide-react";
import { AcceptInvitationButton } from "@/components/organizations/accept-invitation-button";
import { PageContainer } from "@/components/layout/page-container";
import { PageHeader } from "@/components/layout/page-header";
import { Card } from "@/components/ui/card";
import { ROLE_LABELS } from "@/lib/core/permissions";
import { getCurrentUserContext } from "@/lib/data/auth/get-current-user-context";
import { organizationRepository } from "@/lib/data/repositories/organization-repository";

const STATUS_MESSAGE = {
  ACCEPTED: "Esta invitación ya se usó.",
  REVOKED: "Esta invitación fue revocada. Pide una nueva a quien te invitó.",
  EXPIRED: "Esta invitación venció. Pide una nueva a quien te invitó.",
} as const;

export default async function InvitationPage({ params }: PageProps<"/invitacion/[token]">) {
  const { token } = await params;
  const context = await getCurrentUserContext();
  if (!context) redirect(`/login?next=${encodeURIComponent(`/invitacion/${token}`)}`);
  const invitation = await organizationRepository.previewInvitation(decodeURIComponent(token));

  return (
    <PageContainer>
      <PageHeader title="Invitación" icon={<MailOpen />} />
      <Card className="flex flex-col gap-4">
        {!invitation ? (
          <p>Este enlace de invitación no es válido. Revisa que lo copiaste completo.</p>
        ) : invitation.status !== "PENDING" ? (
          <p>{STATUS_MESSAGE[invitation.status]}</p>
        ) : invitation.email !== context.email.toLowerCase() ? (
          <p>
            Esta invitación es para <strong>{invitation.email}</strong> y entraste como <strong>{context.email}</strong>. Cierra sesión y entra con
            la cuenta invitada.
          </p>
        ) : (
          <>
            <p className="text-lg">
              Te invitaron a <strong>{invitation.organizationName}</strong> como <strong>{ROLE_LABELS[invitation.role]}</strong>.
            </p>
            <AcceptInvitationButton token={decodeURIComponent(token)} />
          </>
        )}
        <Link href="/" className="text-sm font-semibold text-primary underline-offset-4 hover:underline">
          Ir al inicio
        </Link>
      </Card>
    </PageContainer>
  );
}
