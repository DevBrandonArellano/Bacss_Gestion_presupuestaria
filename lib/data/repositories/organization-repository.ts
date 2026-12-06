import { createHash, randomBytes, randomUUID, timingSafeEqual } from "node:crypto";
import type { MembershipRole, OrganizationType } from "@prisma/client";
import { assignableRoles, can, canManageMember, ROLE_LABELS } from "@/lib/core/permissions";
import { recordAudit } from "@/lib/data/audit";
import { BusinessRuleError, OwnershipError, RecordNotFoundError } from "@/lib/data/errors";
import { prisma } from "@/lib/data/prisma";
import { withOrgContext, type TransactionClient } from "@/lib/data/with-org-context";

export const INVITATION_TTL_DAYS = 7;

export interface OrganizationOption {
  organizationId: string;
  name: string;
  type: OrganizationType;
  role: MembershipRole;
}

export interface MemberView {
  userId: string;
  email: string;
  name: string;
  role: MembershipRole;
  joinedAt: Date;
}

export interface InvitationPreview {
  organizationName: string;
  role: MembershipRole;
  email: string;
  status: "PENDING" | "ACCEPTED" | "REVOKED" | "EXPIRED";
}

const hashSecret = (secret: string) => createHash("sha256").update(secret).digest("hex");
const normalizeEmail = (email: string) => email.trim().toLowerCase();

/** `<organizationId>.<secreto>` → partes, o `null` si no tiene esa forma. */
function parseToken(token: string): { organizationId: string; tokenHash: string } | null {
  const match = /^([0-9a-f-]{36})\.([A-Za-z0-9_-]{20,})$/i.exec(token.trim());
  return match ? { organizationId: match[1], tokenHash: hashSecret(match[2]) } : null;
}

async function findByToken(tx: TransactionClient, token: string) {
  const parsed = parseToken(token);
  if (!parsed) return null;
  const invitation = await tx.invitation.findFirst({
    where: { organizationId: parsed.organizationId, tokenHash: parsed.tokenHash },
    include: { organization: { select: { name: true } } },
  });
  // El índice único ya garantiza la igualdad; la comparación en tiempo constante es defensa en profundidad.
  if (!invitation || !timingSafeEqual(Buffer.from(invitation.tokenHash), Buffer.from(parsed.tokenHash))) return null;
  return invitation;
}

function statusOf(invitation: { acceptedAt: Date | null; revokedAt: Date | null; expiresAt: Date }, now = new Date()): InvitationPreview["status"] {
  if (invitation.acceptedAt) return "ACCEPTED";
  if (invitation.revokedAt) return "REVOKED";
  if (invitation.expiresAt <= now) return "EXPIRED";
  return "PENDING";
}

/** Membresía del actor en la organización; sin ella o sin permiso de gestión, no hay nada que hacer. */
async function managingActor(tx: TransactionClient, organizationId: string, userId: string) {
  const membership = await tx.membership.findUnique({ where: { organizationId_userId: { organizationId, userId } } });
  if (!membership || !can(membership.role, "members:manage")) {
    throw new OwnershipError("Tu rol no permite gestionar miembros de esta organización.");
  }
  return { userId, role: membership.role };
}

export const organizationRepository = {
  /** Organizaciones del usuario (`memberships` no tiene RLS: se filtra siempre por `userId`). */
  async listForUser(userId: string): Promise<OrganizationOption[]> {
    const memberships = await prisma.membership.findMany({
      where: { userId },
      include: { organization: { select: { name: true, type: true } } },
      orderBy: { createdAt: "asc" },
    });
    return memberships.map((m) => ({ organizationId: m.organizationId, name: m.organization.name, type: m.organization.type, role: m.role }));
  },

  async isMember(userId: string, organizationId: string): Promise<boolean> {
    return (await prisma.membership.count({ where: { userId, organizationId } })) > 0;
  },

  /** Empresa nueva con el creador como OWNER, en una sola transacción bajo el contexto de la nueva organización. */
  async createBusiness(input: { userId: string; name: string }) {
    const name = input.name.trim();
    if (name === "") throw new BusinessRuleError("Escribe el nombre de la empresa.");
    const id = randomUUID();
    return withOrgContext(id, async (tx) => {
      const organization = await tx.organization.create({ data: { id, name, type: "BUSINESS" } });
      await tx.membership.create({ data: { organizationId: id, userId: input.userId, role: "OWNER" } });
      await recordAudit(tx, {
        organizationId: id,
        actorUserId: input.userId,
        action: "ORGANIZATION_CREATED",
        entityType: "Organization",
        entityId: id,
        after: { name, type: "BUSINESS" },
      });
      return organization;
    });
  },

  async members(tx: TransactionClient, organizationId: string): Promise<MemberView[]> {
    const memberships = await tx.membership.findMany({
      where: { organizationId },
      include: { user: { select: { email: true, name: true } } },
      orderBy: { createdAt: "asc" },
    });
    return memberships.map((m) => ({ userId: m.userId, email: m.user.email, name: m.user.name, role: m.role, joinedAt: m.createdAt }));
  },

  async pendingInvitations(tx: TransactionClient, organizationId: string) {
    return tx.invitation.findMany({
      where: { organizationId, acceptedAt: null, revokedAt: null, expiresAt: { gt: new Date() } },
      select: { id: true, email: true, role: true, expiresAt: true, createdAt: true },
      orderBy: { createdAt: "desc" },
    });
  },

  /**
   * Crea una invitación y devuelve el enlace en claro una sola vez (solo se
   * guarda su hash). Una invitación pendiente al mismo correo se reemplaza.
   */
  async invite(tx: TransactionClient, input: { organizationId: string; actorUserId: string; email: string; role: MembershipRole }) {
    const actor = await managingActor(tx, input.organizationId, input.actorUserId);
    const organization = await tx.organization.findUniqueOrThrow({ where: { id: input.organizationId } });
    if (organization.type !== "BUSINESS") throw new BusinessRuleError("Solo se puede invitar a una empresa; tu organización personal es solo tuya.");
    if (!assignableRoles(actor.role).includes(input.role)) {
      throw new OwnershipError(`Tu rol no permite invitar como ${ROLE_LABELS[input.role]}.`);
    }
    const email = normalizeEmail(input.email);
    const existing = await tx.membership.findFirst({ where: { organizationId: input.organizationId, user: { email } } });
    if (existing) throw new BusinessRuleError(`${email} ya es miembro de esta organización.`);

    await tx.invitation.updateMany({
      where: { organizationId: input.organizationId, email, acceptedAt: null, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    const secret = randomBytes(32).toString("base64url");
    const invitation = await tx.invitation.create({
      data: {
        organizationId: input.organizationId,
        email,
        role: input.role,
        tokenHash: hashSecret(secret),
        invitedById: input.actorUserId,
        expiresAt: new Date(Date.now() + INVITATION_TTL_DAYS * 86_400_000),
      },
    });
    await recordAudit(tx, {
      organizationId: input.organizationId,
      actorUserId: input.actorUserId,
      action: "INVITATION_CREATED",
      entityType: "Invitation",
      entityId: invitation.id,
      after: { email, role: input.role },
    });
    return { invitation, token: `${input.organizationId}.${secret}` };
  },

  async revokeInvitation(tx: TransactionClient, input: { organizationId: string; actorUserId: string; id: string }) {
    await managingActor(tx, input.organizationId, input.actorUserId);
    const invitation = await tx.invitation.findFirst({ where: { id: input.id, organizationId: input.organizationId, acceptedAt: null, revokedAt: null } });
    if (!invitation) throw new RecordNotFoundError("la invitación");
    await tx.invitation.update({ where: { id: invitation.id }, data: { revokedAt: new Date() } });
    await recordAudit(tx, {
      organizationId: input.organizationId,
      actorUserId: input.actorUserId,
      action: "INVITATION_REVOKED",
      entityType: "Invitation",
      entityId: invitation.id,
      before: { email: invitation.email, role: invitation.role },
    });
  },

  /** Datos para la página de aceptación; `null` si el enlace no existe. */
  async previewInvitation(token: string): Promise<InvitationPreview | null> {
    const parsed = parseToken(token);
    if (!parsed) return null;
    const invitation = await withOrgContext(parsed.organizationId, (tx) => findByToken(tx, token));
    if (!invitation) return null;
    return { organizationName: invitation.organization.name, role: invitation.role, email: invitation.email, status: statusOf(invitation) };
  },

  /** Acepta la invitación con la sesión de `email` y devuelve la organización a la que se unió. */
  async acceptInvitation(input: { token: string; userId: string; email: string }): Promise<string> {
    const parsed = parseToken(input.token);
    if (!parsed) throw new RecordNotFoundError("la invitación");
    return withOrgContext(parsed.organizationId, async (tx) => {
      const invitation = await findByToken(tx, input.token);
      if (!invitation) throw new RecordNotFoundError("la invitación");
      const status = statusOf(invitation);
      if (status === "ACCEPTED") throw new BusinessRuleError("Esta invitación ya se usó.");
      if (status === "REVOKED") throw new BusinessRuleError("Esta invitación fue revocada. Pide una nueva.");
      if (status === "EXPIRED") throw new BusinessRuleError("Esta invitación venció. Pide una nueva.");
      if (normalizeEmail(input.email) !== invitation.email) {
        throw new BusinessRuleError(`La invitación es para otro correo (${invitation.email}). Entra con esa cuenta.`);
      }
      const already = await tx.membership.findUnique({
        where: { organizationId_userId: { organizationId: parsed.organizationId, userId: input.userId } },
      });
      if (!already) {
        await tx.membership.create({ data: { organizationId: parsed.organizationId, userId: input.userId, role: invitation.role } });
      }
      await tx.invitation.update({ where: { id: invitation.id }, data: { acceptedAt: new Date() } });
      await recordAudit(tx, {
        organizationId: parsed.organizationId,
        actorUserId: input.userId,
        action: "INVITATION_ACCEPTED",
        entityType: "Invitation",
        entityId: invitation.id,
        after: { email: invitation.email, role: invitation.role },
      });
      return parsed.organizationId;
    });
  },

  async changeRole(tx: TransactionClient, input: { organizationId: string; actorUserId: string; targetUserId: string; role: MembershipRole }) {
    const actor = await managingActor(tx, input.organizationId, input.actorUserId);
    const target = await tx.membership.findUnique({
      where: { organizationId_userId: { organizationId: input.organizationId, userId: input.targetUserId } },
    });
    if (!target) throw new RecordNotFoundError("el miembro");
    if (!canManageMember(actor, target) || !assignableRoles(actor.role).includes(input.role)) {
      throw new OwnershipError("Tu rol no permite hacer ese cambio.");
    }
    await tx.membership.update({ where: { id: target.id }, data: { role: input.role } });
    await recordAudit(tx, {
      organizationId: input.organizationId,
      actorUserId: input.actorUserId,
      action: "MEMBER_ROLE_CHANGED",
      entityType: "Membership",
      entityId: target.id,
      before: { userId: target.userId, role: target.role },
      after: { userId: target.userId, role: input.role },
    });
  },

  async removeMember(tx: TransactionClient, input: { organizationId: string; actorUserId: string; targetUserId: string }) {
    const actor = await managingActor(tx, input.organizationId, input.actorUserId);
    const target = await tx.membership.findUnique({
      where: { organizationId_userId: { organizationId: input.organizationId, userId: input.targetUserId } },
    });
    if (!target) throw new RecordNotFoundError("el miembro");
    if (!canManageMember(actor, target)) throw new OwnershipError("Tu rol no permite quitar a este miembro.");
    await tx.membership.delete({ where: { id: target.id } });
    await recordAudit(tx, {
      organizationId: input.organizationId,
      actorUserId: input.actorUserId,
      action: "MEMBER_REMOVED",
      entityType: "Membership",
      entityId: target.id,
      before: { userId: target.userId, role: target.role },
    });
  },
};
