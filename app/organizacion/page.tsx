import { redirect } from "next/navigation";
import { Building2, Mail, UserMinus } from "lucide-react";
import { PageContainer } from "@/components/layout/page-container";
import { PageHeader } from "@/components/layout/page-header";
import { CreateOrganizationForm } from "@/components/organizations/create-organization-form";
import { InviteForm } from "@/components/organizations/invite-form";
import { MemberRoleForm } from "@/components/organizations/member-role-form";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ConfirmActionButton } from "@/components/ui/confirm-action-button";
import { assignableRoles, can, canManageMember, ROLE_LABELS } from "@/lib/core/permissions";
import { getCurrentUserContext } from "@/lib/data/auth/get-current-user-context";
import { removeMemberAction, revokeInvitationAction } from "@/lib/data/organizations/actions";
import { organizationRepository } from "@/lib/data/repositories/organization-repository";
import { withOrgContext } from "@/lib/data/with-org-context";
import { formatDate } from "@/lib/format";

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

  return (
    <PageContainer>
      <PageHeader
        title="Organización"
        description={`${context.organizationName} · ${isBusiness ? "Empresa" : "Personal"} · tu rol: ${ROLE_LABELS[context.role]}`}
        icon={<Building2 />}
      />

      {isBusiness ? (
        <Card>
          <CardHeader>
            <div className="flex flex-col gap-0.5">
              <CardTitle>Miembros</CardTitle>
              <CardDescription>Todos ven los datos de la empresa; lo que cada uno puede cambiar depende de su rol.</CardDescription>
            </div>
          </CardHeader>
          <ul className="flex flex-col gap-2" aria-label="Miembros">
            {members.map((member) => (
              <li
                key={member.userId}
                className="flex flex-wrap items-center justify-between gap-3 rounded-2xl p-3 neu-inset-sm"
                data-member={member.email}
              >
                <span className="flex flex-col">
                  <span className="font-semibold">{member.email}</span>
                  <span className="text-xs text-muted-foreground">
                    {ROLE_LABELS[member.role]} · desde {formatDate(member.joinedAt)}
                    {member.userId === context.userId ? " · tú" : ""}
                  </span>
                </span>
                {canManageMember(actor, member) ? (
                  <span className="flex flex-wrap items-center gap-2">
                    <MemberRoleForm userId={member.userId} email={member.email} role={member.role} roles={assignableRoles(context.role)} />
                    <ConfirmActionButton
                      action={removeMemberAction}
                      id={member.userId}
                      variant="ghost"
                      confirm={`¿Quitar a ${member.email}?`}
                      confirmLabel="Sí, quitar"
                    >
                      <UserMinus aria-hidden /> Quitar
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
              <CardTitle>Invitar</CardTitle>
              <CardDescription>La persona recibe un enlace que vence en 7 días y solo funciona con ese email.</CardDescription>
            </div>
          </CardHeader>
          <InviteForm roles={assignableRoles(context.role)} />
          {invitations.length > 0 ? (
            <ul className="flex flex-col gap-2" aria-label="Invitaciones pendientes">
              {invitations.map((invitation) => (
                <li key={invitation.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl p-3 neu-inset-sm">
                  <span className="flex items-center gap-2 text-sm">
                    <Mail aria-hidden className="size-4 text-muted-foreground" />
                    {invitation.email} · {ROLE_LABELS[invitation.role]} · vence el {formatDate(invitation.expiresAt)}
                  </span>
                  <ConfirmActionButton action={revokeInvitationAction} id={invitation.id} variant="ghost">
                    Revocar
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
            <CardTitle>Crear una empresa</CardTitle>
            <CardDescription>
              Una organización aparte para llevar el presupuesto de un negocio con tu equipo. Tus finanzas personales siguen separadas:
              cambia entre ellas con el selector de arriba.
            </CardDescription>
          </div>
        </CardHeader>
        <CreateOrganizationForm />
      </Card>
    </PageContainer>
  );
}
