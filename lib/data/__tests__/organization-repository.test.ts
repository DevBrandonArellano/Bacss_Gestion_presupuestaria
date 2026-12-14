import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { BusinessRuleError, OwnershipError, RecordNotFoundError } from "@/lib/data/errors";
import { prisma } from "@/lib/data/prisma";
import { organizationRepository } from "@/lib/data/repositories/organization-repository";
import { withOrgContext } from "@/lib/data/with-org-context";

const runDbTests = process.env.RUN_DB_TESTS === "true";

async function newUser(label: string) {
  return prisma.user.create({ data: { email: `${label}-${randomUUID().slice(0, 8)}@test.local`, name: label } });
}

/** Empresa con su dueño y un usuario que todavía no es miembro. */
async function seedBusiness(label: string) {
  const owner = await newUser(`${label}-owner`);
  const outsider = await newUser(`${label}-guest`);
  const org = await organizationRepository.createBusiness({ userId: owner.id, name: `  Empresa ${label}  ` });
  return { owner, outsider, org };
}

async function invite(orgId: string, actorUserId: string, email: string, role: "ADMIN" | "EMPLOYEE" | "VIEWER" | "OWNER" = "EMPLOYEE") {
  return withOrgContext(orgId, (tx) => organizationRepository.invite(tx, { organizationId: orgId, actorUserId, email, role }));
}

describe.runIf(runDbTests)("organizationRepository", () => {
  it("crear una empresa deja al creador como OWNER y lo audita", async () => {
    const { owner, org } = await seedBusiness("create");
    expect(org).toMatchObject({ name: "Empresa create", type: "BUSINESS" });
    const orgs = await organizationRepository.listForUser(owner.id);
    expect(orgs).toEqual([{ organizationId: org.id, name: "Empresa create", type: "BUSINESS", role: "OWNER" }]);
    const audits = await withOrgContext(org.id, (tx) => tx.auditLog.findMany({ where: { organizationId: org.id }, select: { action: true } }));
    expect(audits.map((a) => a.action)).toEqual(["ORGANIZATION_CREATED"]);
  });

  it("invitar y aceptar: guarda solo el hash, crea la membresía con el rol pedido y el enlace no se reutiliza", async () => {
    const { owner, outsider, org } = await seedBusiness("accept");
    const { token, invitation } = await invite(org.id, owner.id, outsider.email.toUpperCase());
    expect(invitation.email).toBe(outsider.email);
    expect(token.startsWith(`${org.id}.`)).toBe(true);
    const stored = await withOrgContext(org.id, (tx) => tx.invitation.findUniqueOrThrow({ where: { id: invitation.id } }));
    expect(stored.tokenHash).not.toContain(token.split(".")[1]);

    const preview = await organizationRepository.previewInvitation(token);
    expect(preview).toMatchObject({ organizationName: "Empresa accept", role: "EMPLOYEE", email: outsider.email, status: "PENDING" });

    const joined = await organizationRepository.acceptInvitation({ token, userId: outsider.id, email: outsider.email });
    expect(joined).toBe(org.id);
    expect(await organizationRepository.listForUser(outsider.id)).toEqual([
      { organizationId: org.id, name: "Empresa accept", type: "BUSINESS", role: "EMPLOYEE" },
    ]);
    await expect(organizationRepository.acceptInvitation({ token, userId: outsider.id, email: outsider.email })).rejects.toBeInstanceOf(
      BusinessRuleError,
    );
    const audits = await withOrgContext(org.id, (tx) => tx.auditLog.findMany({ where: { organizationId: org.id }, select: { action: true } }));
    expect(audits.map((a) => a.action).sort()).toEqual(["INVITATION_ACCEPTED", "INVITATION_CREATED", "ORGANIZATION_CREATED"]);
  });

  it("rechaza: otro email, enlace vencido, revocado o manipulado", async () => {
    const { owner, outsider, org } = await seedBusiness("reject");
    const other = await newUser("reject-other");
    const { token, invitation } = await invite(org.id, owner.id, outsider.email);

    await expect(organizationRepository.acceptInvitation({ token, userId: other.id, email: other.email })).rejects.toThrow(/otro correo/);
    await expect(
      organizationRepository.acceptInvitation({ token: `${org.id}.manipulado`, userId: outsider.id, email: outsider.email }),
    ).rejects.toBeInstanceOf(RecordNotFoundError);
    await expect(organizationRepository.acceptInvitation({ token: "basura", userId: outsider.id, email: outsider.email })).rejects.toBeInstanceOf(
      RecordNotFoundError,
    );

    await withOrgContext(org.id, (tx) => tx.invitation.update({ where: { id: invitation.id }, data: { expiresAt: new Date(Date.now() - 1000) } }));
    await expect(organizationRepository.acceptInvitation({ token, userId: outsider.id, email: outsider.email })).rejects.toThrow(/venció/);

    const second = await invite(org.id, owner.id, outsider.email);
    await withOrgContext(org.id, (tx) =>
      organizationRepository.revokeInvitation(tx, { organizationId: org.id, actorUserId: owner.id, id: second.invitation.id }),
    );
    await expect(
      organizationRepository.acceptInvitation({ token: second.token, userId: outsider.id, email: outsider.email }),
    ).rejects.toThrow(/revocada/);
  });

  it("reglas: solo empresas, sin miembros repetidos, y un ADMIN no puede invitar ni ascender a OWNER/ADMIN", async () => {
    const { owner, outsider, org } = await seedBusiness("rules");
    const personal = await prisma.organization.create({ data: { name: "Personal", memberships: { create: { userId: owner.id, role: "OWNER" } } } });
    await expect(invite(personal.id, owner.id, outsider.email)).rejects.toThrow(/empresa/);
    await expect(invite(org.id, owner.id, owner.email)).rejects.toThrow(/ya es miembro/);

    const admin = await newUser("rules-admin");
    await organizationRepository.acceptInvitation({ token: (await invite(org.id, owner.id, admin.email, "ADMIN")).token, userId: admin.id, email: admin.email });
    await expect(invite(org.id, admin.id, outsider.email, "ADMIN")).rejects.toBeInstanceOf(OwnershipError);
    await expect(
      withOrgContext(org.id, (tx) =>
        organizationRepository.changeRole(tx, { organizationId: org.id, actorUserId: admin.id, targetUserId: owner.id, role: "VIEWER" }),
      ),
    ).rejects.toBeInstanceOf(OwnershipError);
  });

  it("cambiar rol y quitar miembro, auditados; nadie se cambia a sí mismo", async () => {
    const { owner, outsider, org } = await seedBusiness("roles");
    await organizationRepository.acceptInvitation({ token: (await invite(org.id, owner.id, outsider.email)).token, userId: outsider.id, email: outsider.email });

    await withOrgContext(org.id, (tx) =>
      organizationRepository.changeRole(tx, { organizationId: org.id, actorUserId: owner.id, targetUserId: outsider.id, role: "VIEWER" }),
    );
    const members = await withOrgContext(org.id, (tx) => organizationRepository.members(tx, org.id));
    expect(members.map((m) => [m.email, m.role])).toEqual([
      [owner.email, "OWNER"],
      [outsider.email, "VIEWER"],
    ]);
    await expect(
      withOrgContext(org.id, (tx) =>
        organizationRepository.changeRole(tx, { organizationId: org.id, actorUserId: owner.id, targetUserId: owner.id, role: "ADMIN" }),
      ),
    ).rejects.toBeInstanceOf(OwnershipError);

    await withOrgContext(org.id, (tx) =>
      organizationRepository.removeMember(tx, { organizationId: org.id, actorUserId: owner.id, targetUserId: outsider.id }),
    );
    expect(await organizationRepository.listForUser(outsider.id)).toEqual([]);
    const audits = await withOrgContext(org.id, (tx) => tx.auditLog.findMany({ where: { organizationId: org.id }, select: { action: true } }));
    expect(audits.map((a) => a.action)).toEqual(expect.arrayContaining(["MEMBER_ROLE_CHANGED", "MEMBER_REMOVED"]));
  });

  it("aislamiento: otra organización no ve las invitaciones ni los miembros ajenos", async () => {
    const a = await seedBusiness("iso-a");
    const b = await seedBusiness("iso-b");
    await invite(a.org.id, a.owner.id, a.outsider.email);
    const seenFromB = await withOrgContext(b.org.id, (tx) => organizationRepository.pendingInvitations(tx, a.org.id));
    expect(seenFromB).toEqual([]);
    const membersFromB = await withOrgContext(b.org.id, (tx) => organizationRepository.members(tx, b.org.id));
    expect(membersFromB.map((m) => m.email)).toEqual([b.owner.email]);
  });
});
