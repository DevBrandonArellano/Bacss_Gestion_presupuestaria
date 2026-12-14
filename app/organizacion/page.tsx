import { redirect } from "next/navigation";
import { Building2, Mail, UserMinus } from "lucide-react";
import { PageContainer } from "@/components/layout/page-container";
import { PageHeader } from "@/components/layout/page-header";
import { CreateOrganizationForm } from "@/components/organizations/create-organization-form";
import { InviteForm } from "@/components/organizations/invite-form";
import { MemberRoleForm } from "@/components/organizations/member-role-form";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ConfirmActionButton } from "@/components/ui/confirm-action-button";
import { assignableRoles, can, canManageMember } from "@/lib/core/permissions";
import { getCurrentUserContext } from "@/lib/data/auth/get-current-user-context";
import { removeMemberAction, revokeInvitationAction } from "@/lib/data/organizations/actions";
import { organizationRepository } from "@/lib/data/repositories/organization-repository";
import { withOrgContext } from "@/lib/data/with-org-context";
import { getI18n } from "@/lib/i18n/server";
import { interpolate } from "@/lib/i18n/translate";

export default async function OrganizationPage() {
  const context = await getCurrentUserContext();
  if (!context) redirect("/login");
  const isBusiness = context.organizationType === "BUSINESS";
  const manages = isBusiness && can(context.role, "members:manage");

  const [members, invitations] = await withOrgContext(context.organizationId, async (tx) => [
    await organizationRepository.members(tx, context.organizationId),
    manages ? await organizationRepository.pendingInvitations(tx, context.organizationId) : [],
  ] as const);
  const actor = { userId: context.userId, role: context.role };
  const { d, f } = await getI18n();
  const t = d.organizations;
  const roles = d.common.roles;

  return (
    <PageContainer>
      <PageHeader
        title={t.title}
        description={interpolate(t.summary, { name: context.organizationName, type: isBusiness ? t.business : t.personal, role: roles[context.role] })}
        icon={<Building2 />}
      />

      {isBusiness ? (
        <Card>
          <CardHeader>
            <div className="flex flex-col gap-0.5">
              <CardTitle>{t.members}</CardTitle>
              <CardDescription>{t.membersDescription}</CardDescription>
            </div>
          </CardHeader>
          <ul className="flex flex-col gap-2" aria-label={t.members}>
            {members.map((member) => (
              <li
                key={member.userId}
                className="flex flex-wrap items-center justify-between gap-3 rounded-2xl p-3 neu-inset-sm"
                data-member={member.email}
              >
                <span className="flex flex-col">
                  <span className="font-semibold">{member.email}</span>
                  <span className="text-xs text-muted-foreground">
                    {interpolate(t.memberSince, { role: roles[member.role], date: f.date(member.joinedAt) })}
                    {member.userId === context.userId ? t.you : ""}
                  </span>
                </span>
                {canManageMember(actor, member) ? (
                  <span className="flex flex-wrap items-center gap-2">
                    <MemberRoleForm userId={member.userId} email={member.email} role={member.role} roles={assignableRoles(context.role)} />
                    <ConfirmActionButton
                      action={removeMemberAction}
                      id={member.userId}
                      variant="ghost"
                      confirm={interpolate(t.removeConfirm, { email: member.email })}
                      confirmLabel={t.removeYes}
                    >
                      <UserMinus aria-hidden /> {t.remove}
                    </ConfirmActionButton>
                  </span>
                ) : null}
              </li>
            ))}
          </ul>
        </Card>
      ) : null}

      {manages ? (
        <Card>
          <CardHeader>
            <div className="flex flex-col gap-0.5">
              <CardTitle>{t.invite}</CardTitle>
              <CardDescription>{t.inviteDescription}</CardDescription>
            </div>
          </CardHeader>
          <InviteForm roles={assignableRoles(context.role)} />
          {invitations.length > 0 ? (
            <ul className="flex flex-col gap-2" aria-label={t.pending}>
              {invitations.map((invitation) => (
                <li key={invitation.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl p-3 neu-inset-sm">
                  <span className="flex items-center gap-2 text-sm">
                    <Mail aria-hidden className="size-4 text-muted-foreground" />
                    {interpolate(t.pendingItem, { email: invitation.email, role: roles[invitation.role], date: f.date(invitation.expiresAt) })}
                  </span>
                  <ConfirmActionButton action={revokeInvitationAction} id={invitation.id} variant="ghost">
                    {t.revoke}
                  </ConfirmActionButton>
                </li>
              ))}
            </ul>
          ) : null}
        </Card>
      ) : null}

      <Card>
        <CardHeader>
          <div className="flex flex-col gap-0.5">
            <CardTitle>{t.createTitle}</CardTitle>
            <CardDescription>
              {t.createDescription}
            </CardDescription>
          </div>
        </CardHeader>
        <CreateOrganizationForm />
      </Card>
    </PageContainer>
  );
}
