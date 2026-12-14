import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { RecordNotFoundError } from "@/lib/data/errors";
import { prisma } from "@/lib/data/prisma";
import { syncBudgetAlerts } from "@/lib/data/repositories/alerts-repository";
import { notificationRepository } from "@/lib/data/repositories/notification-repository";
import { withOrgContext } from "@/lib/data/with-org-context";
import { seedOrg, type SeededOrg } from "./fixtures";

const runDbTests = process.env.RUN_DB_TESTS === "true";

/** Segundo miembro de la misma organización. */
async function addMember(s: SeededOrg) {
  const user = await prisma.user.create({ data: { email: `member-${randomUUID().slice(0, 8)}@test.local`, name: "Otro" } });
  await prisma.membership.create({ data: { userId: user.id, organizationId: s.org.id, role: "FINANCE" } });
  return user;
}

async function notify(orgId: string, userId: string, title: string, minutesAgo = 0) {
  return withOrgContext(orgId, (tx) =>
    tx.notification.create({
      data: { userId, type: "WARNING", title, body: `${title} (cuerpo)`, createdAt: new Date(Date.now() - minutesAgo * 60_000) },
    }),
  );
}

describe.runIf(runDbTests)("notificationRepository: bandeja y preferencias", () => {
  it("cada persona ve solo sus notificaciones (ni las de otro miembro ni las de otra organización)", async () => {
    const s = await seedOrg("notif-own");
    const member = await addMember(s);
    const other = await seedOrg("notif-other");
    await notify(s.org.id, s.user.id, "Vieja", 10);
    await notify(s.org.id, s.user.id, "Nueva", 1);
    await notify(s.org.id, member.id, "Del otro miembro");
    await notify(other.org.id, other.user.id, "De otra org");

    const mine = await withOrgContext(s.org.id, (tx) => notificationRepository.listForUser(tx, s.user.id));
    expect(mine.map((n) => n.title)).toEqual(["Nueva", "Vieja"]);
    const count = await withOrgContext(s.org.id, (tx) => notificationRepository.unreadCount(tx, s.user.id));
    expect(count).toBe(2);
  });

  it("marcar como leída, marcar todas y archivar; no se puede tocar la notificación de otro", async () => {
    const s = await seedOrg("notif-actions");
    const member = await addMember(s);
    const a = await notify(s.org.id, s.user.id, "A");
    await notify(s.org.id, s.user.id, "B");
    const theirs = await notify(s.org.id, member.id, "Ajena");

    await withOrgContext(s.org.id, (tx) => notificationRepository.markRead(tx, { userId: s.user.id, id: a.id }));
    expect(await withOrgContext(s.org.id, (tx) => notificationRepository.unreadCount(tx, s.user.id))).toBe(1);

    await withOrgContext(s.org.id, (tx) => notificationRepository.markAllRead(tx, s.user.id));
    expect(await withOrgContext(s.org.id, (tx) => notificationRepository.unreadCount(tx, s.user.id))).toBe(0);
    // markAllRead no toca las del otro miembro.
    expect(await withOrgContext(s.org.id, (tx) => notificationRepository.unreadCount(tx, member.id))).toBe(1);

    await withOrgContext(s.org.id, (tx) => notificationRepository.archive(tx, { userId: s.user.id, id: a.id }));
    const inbox = await withOrgContext(s.org.id, (tx) => notificationRepository.listForUser(tx, s.user.id));
    expect(inbox.map((n) => n.title)).toEqual(["B"]);
    const archived = await withOrgContext(s.org.id, (tx) =>
      notificationRepository.listForUser(tx, s.user.id, { archived: true }),
    );
    expect(archived.map((n) => n.title)).toEqual(["A"]);

    await expect(
      withOrgContext(s.org.id, (tx) => notificationRepository.markRead(tx, { userId: s.user.id, id: theirs.id })),
    ).rejects.toBeInstanceOf(RecordNotFoundError);
    await expect(
      withOrgContext(s.org.id, (tx) => notificationRepository.archive(tx, { userId: s.user.id, id: theirs.id })),
    ).rejects.toBeInstanceOf(RecordNotFoundError);
  });

  it("las preferencias empiezan con los valores por defecto y se guardan por persona", async () => {
    const s = await seedOrg("notif-prefs");
    const member = await addMember(s);
    const initial = await withOrgContext(s.org.id, (tx) => notificationRepository.getPreferences(tx, s.user.id));
    expect(initial.every((row) => row.channels.INAPP && !row.channels.EMAIL)).toBe(true);

    await withOrgContext(s.org.id, (tx) =>
      notificationRepository.savePreferences(tx, s.user.id, [
        { channel: "EMAIL", alertType: "THRESHOLD", enabled: true },
        { channel: "INAPP", alertType: "IDLE", enabled: false },
      ]),
    );
    // Guardar dos veces es idempotente (upsert).
    await withOrgContext(s.org.id, (tx) =>
      notificationRepository.savePreferences(tx, s.user.id, [{ channel: "EMAIL", alertType: "THRESHOLD", enabled: true }]),
    );

    const saved = await withOrgContext(s.org.id, (tx) => notificationRepository.getPreferences(tx, s.user.id));
    expect(saved.find((r) => r.alertType === "THRESHOLD")?.channels).toEqual({ INAPP: true, EMAIL: true });
    expect(saved.find((r) => r.alertType === "IDLE")?.channels).toEqual({ INAPP: false, EMAIL: false });
    const theirs = await withOrgContext(s.org.id, (tx) => notificationRepository.getPreferences(tx, member.id));
    expect(theirs.find((r) => r.alertType === "THRESHOLD")?.channels.EMAIL).toBe(false);
  });

  it("el cron de alertas no crea notificaciones in-app para quien las desactivó", async () => {
    const s = await seedOrg("notif-cron");
    const member = await addMember(s);
    const now = new Date();
    await withOrgContext(s.org.id, async (tx) => {
      await tx.budget.create({
        data: {
          organizationId: s.org.id,
          name: "Mes actual",
          periodType: "MONTHLY",
          startDate: new Date(now.getFullYear(), now.getMonth(), 1),
          endDate: new Date(now.getFullYear(), now.getMonth() + 1, 0),
          totalAmount: 100,
          allowFlexible: false,
          allocations: { create: { categoryId: s.food.id, amount: 100, allocationType: "FIXED" } },
        },
      });
      await tx.expense.create({
        data: {
          organizationId: s.org.id,
          createdById: s.user.id,
          accountId: s.account.id,
          categoryId: s.food.id,
          amount: 100,
          date: now,
          description: "Agota el presupuesto",
        },
      });
      await notificationRepository.savePreferences(tx, member.id, [
        { channel: "INAPP", alertType: "THRESHOLD", enabled: false },
      ]);
    });

    const result = await withOrgContext(s.org.id, (tx) => syncBudgetAlerts(tx, s.org.id));
    expect(result.created).toBeGreaterThan(0);

    const byUser = await withOrgContext(s.org.id, (tx) =>
      tx.notification.findMany({
        where: { userId: { in: [s.user.id, member.id] } },
        include: { budgetAlert: { select: { type: true } } },
      }),
    );
    const types = (userId: string) => byUser.filter((n) => n.userId === userId).map((n) => n.budgetAlert?.type);
    expect(types(s.user.id)).toContain("THRESHOLD");
    expect(types(member.id)).not.toContain("THRESHOLD");
    // El envío externo (email) sigue recibiendo a todos: el NotificationService filtra por canal.
    expect(result.notifications.filter((n) => n.alertType === "THRESHOLD").map((n) => n.userId).sort()).toEqual(
      [s.user.id, member.id].sort(),
    );
  });
});
