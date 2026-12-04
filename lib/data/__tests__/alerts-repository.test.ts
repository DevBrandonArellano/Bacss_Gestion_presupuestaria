import { afterEach, describe, expect, it } from "vitest";
import { prisma } from "@/lib/data/prisma";
import { syncBudgetAlerts } from "@/lib/data/repositories/alerts-repository";
import { withOrgContext } from "@/lib/data/with-org-context";

// Test de integración contra la DB real (mismo patrón que dashboard-repository.test.ts).
const runDbTests = process.env.RUN_DB_TESTS === "true";

describe.runIf(runDbTests)("syncBudgetAlerts", () => {
  // Corre contra el Postgres efímero de tests (docker-compose.test.yml), que se
  // recrea en cada `npm run db:test:reset`. Aun así limpia lo que crea, para
  // que cada caso arranque sin las alertas del anterior.
  const createdOrgIds: string[] = [];
  const createdUserIds: string[] = [];

  afterEach(async () => {
    // Orden explícito: `expenses` y `budget_category_allocations` tienen FK
    // `onDelete: Restrict` hacia `categories` (integridad financiera), así
    // que el cascade de `Organization` no las limpia solo — hay que borrarlas
    // antes o el delete de la organización falla con una violación de FK.
    // Y como esas tablas tienen RLS activo (§K), el delete tiene que correr
    // dentro de `withOrgContext` — con el `prisma` global (sin contexto) no
    // matchea ninguna fila y falla en silencio.
    for (const orgId of createdOrgIds) {
      await withOrgContext(orgId, async (tx) => {
        await tx.notification.deleteMany({ where: { budgetAlert: { organizationId: orgId } } });
        await tx.budgetAlert.deleteMany({ where: { organizationId: orgId } });
        await tx.expense.deleteMany({ where: { organizationId: orgId } });
        await tx.budget2CategoryAllocation.deleteMany({ where: { budget: { organizationId: orgId } } });
      });
    }
    await prisma.organization.deleteMany({ where: { id: { in: createdOrgIds } } });
    await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
    createdOrgIds.length = 0;
    createdUserIds.length = 0;
  });

  async function seedBudgetOverThreshold() {
    const user = await prisma.user.create({ data: { email: `alerts-${Date.now()}@test.local`, name: "Test" } });
    const org = await prisma.organization.create({
      data: { name: "Org Alertas", memberships: { create: { userId: user.id, role: "OWNER" } } },
    });
    createdUserIds.push(user.id);
    createdOrgIds.push(org.id);

    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0);

    const { allocationId, accountId } = await withOrgContext(org.id, async (tx) => {
      const account = await tx.account.create({ data: { organizationId: org.id, name: "Efectivo", type: "CASH" } });
      const category = await tx.category.create({
        data: { organizationId: org.id, name: "Alimentación", kind: "EXPENSE" },
      });
      const budget = await tx.budget.create({
        data: {
          organizationId: org.id,
          name: "Mes actual",
          periodType: "MONTHLY",
          startDate: startOfMonth,
          endDate: endOfMonth,
          totalAmount: 100,
          allowFlexible: false,
          allocations: { create: { categoryId: category.id, amount: 100, allocationType: "FIXED" } },
        },
        include: { allocations: true },
      });

      await tx.expense.create({
        data: {
          organizationId: org.id,
          createdById: user.id,
          accountId: account.id,
          categoryId: category.id,
          amount: 100,
          date: now,
          description: "Gasto que agota el presupuesto",
          expenseType: "VARIABLE",
        },
      });

      return { allocationId: budget.allocations[0].id, accountId: account.id };
    });

    return { user, org, allocationId, accountId };
  }

  it("crea un BudgetAlert + Notification al cruzar el umbral, y no duplica la notificación al re-sincronizar sin cambios", { timeout: 20_000 }, async () => {
    const { user, org } = await seedBudgetOverThreshold();

    const first = await withOrgContext(org.id, (tx) => syncBudgetAlerts(tx, org.id));
    expect(first.created).toBeGreaterThan(0);
    // `notifications` es lo que el cron (`app/api/cron/alerts/route.ts`) le
    // pasa a `NotificationService.send()` *después* de que esta transacción
    // cierre — un elemento por miembro de la organización, con la misma
    // forma que `NotificationPayload`.
    //
    // `arrayContaining` y no igualdad exacta: gastar el 100% del presupuesto
    // también dispara PROJECTION/VELOCITY según el día del mes en que corra
    // el test (al inicio del período el ritmo de gasto es "alto") — exigir
    // solo THRESHOLD hacía el test dependiente de la fecha.
    expect(first.notifications).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ userId: user.id, type: "CRITICAL", alertType: "THRESHOLD" }),
      ]),
    );
    expect(first.notifications.every((n) => n.userId === user.id)).toBe(true);

    const alertsAfterFirst = await withOrgContext(org.id, (tx) =>
      tx.budgetAlert.findMany({ where: { organizationId: org.id, type: "THRESHOLD" } }),
    );
    expect(alertsAfterFirst).toHaveLength(1);
    expect(alertsAfterFirst[0].status).toBe("ACTIVE");

    const notificationsAfterFirst = await withOrgContext(org.id, (tx) =>
      tx.notification.findMany({ where: { userId: user.id } }),
    );
    expect(notificationsAfterFirst.length).toBeGreaterThan(0);
    const countAfterFirst = notificationsAfterFirst.length;

    // Re-sincronizar sin que cambie nada no debe crear una Notification nueva
    // para el mismo dedupeKey (anti-spam, sección 46).
    const second = await withOrgContext(org.id, (tx) => syncBudgetAlerts(tx, org.id));
    expect(second.created).toBe(0);

    const notificationsAfterSecond = await withOrgContext(org.id, (tx) =>
      tx.notification.findMany({ where: { userId: user.id } }),
    );
    expect(notificationsAfterSecond).toHaveLength(countAfterFirst);
  });

  it("resuelve el BudgetAlert cuando la situación deja de disparar la regla", { timeout: 20_000 }, async () => {
    const { org, allocationId } = await seedBudgetOverThreshold();

    await withOrgContext(org.id, (tx) => syncBudgetAlerts(tx, org.id));
    const active = await withOrgContext(org.id, (tx) =>
      tx.budgetAlert.findMany({ where: { organizationId: org.id, type: "THRESHOLD", status: "ACTIVE" } }),
    );
    expect(active).toHaveLength(1);

    // Subir la asignación deja el gasto muy por debajo del umbral → la regla
    // ya no se dispara.
    await withOrgContext(org.id, (tx) =>
      tx.budget2CategoryAllocation.update({ where: { id: allocationId }, data: { amount: 10_000 } }),
    );

    const result = await withOrgContext(org.id, (tx) => syncBudgetAlerts(tx, org.id));
    expect(result.resolved).toBeGreaterThan(0);

    const resolved = await withOrgContext(org.id, (tx) =>
      tx.budgetAlert.findMany({ where: { organizationId: org.id, type: "THRESHOLD" } }),
    );
    expect(resolved).toHaveLength(1);
    expect(resolved[0].status).toBe("RESOLVED");
  });
});
