import { describe, expect, it } from "vitest";
import { auditRepository } from "@/lib/data/repositories/audit-repository";
import { withOrgContext } from "@/lib/data/with-org-context";
import { seedOrg, type SeededOrg } from "./fixtures";

const runDbTests = process.env.RUN_DB_TESTS === "true";

/** Tres entradas con horas explícitas: en una misma transacción podrían compartir `createdAt` y el orden no sería determinista. */
async function seedAudits(s: SeededOrg) {
  const at = (minutesAgo: number) => new Date(Date.now() - minutesAgo * 60_000);
  const base = { organizationId: s.org.id, actorUserId: s.user.id };
  await withOrgContext(s.org.id, async (tx) => {
    await tx.auditLog.create({ data: { ...base, action: "EXPENSE_CREATED", entityType: "Expense", entityId: "e1", after: { amount: 10 }, createdAt: at(3) } });
    await tx.auditLog.create({
      data: {
        ...base,
        action: "EXPENSE_UPDATED",
        entityType: "Expense",
        entityId: "e1",
        before: { amount: 10, description: "Pan" },
        after: { amount: 12, description: "Pan" },
        createdAt: at(2),
      },
    });
    await tx.auditLog.create({ data: { ...base, action: "ACCOUNT_CREATED", entityType: "Account", entityId: "a1", after: { name: "Caja" }, createdAt: at(1) } });
  });
}

describe.runIf(runDbTests)("auditRepository", () => {
  it("lista de lo más reciente a lo más antiguo, con el actor y solo los campos que cambiaron", async () => {
    const s = await seedOrg("aud-list");
    await seedAudits(s);
    const { entries, hasMore } = await withOrgContext(s.org.id, (tx) => auditRepository.list(tx, s.org.id, {}));
    expect(hasMore).toBe(false);
    expect(entries.map((e) => e.action)).toEqual(["ACCOUNT_CREATED", "EXPENSE_UPDATED", "EXPENSE_CREATED"]);
    expect(entries[1]).toMatchObject({ actorEmail: s.user.email, entityType: "Expense", changes: [{ field: "amount", before: "10", after: "12" }] });
  });

  it("filtra por entidad, actor y fechas; pagina", async () => {
    const s = await seedOrg("aud-filter");
    await seedAudits(s);
    const byEntity = await withOrgContext(s.org.id, (tx) => auditRepository.list(tx, s.org.id, { entityType: "Account" }));
    expect(byEntity.entries.map((e) => e.action)).toEqual(["ACCOUNT_CREATED"]);
    const byOtherActor = await withOrgContext(s.org.id, (tx) => auditRepository.list(tx, s.org.id, { actorUserId: "00000000-0000-0000-0000-000000000000" }));
    expect(byOtherActor.entries).toEqual([]);
    const future = new Date(Date.now() + 86_400_000 * 2);
    const byDate = await withOrgContext(s.org.id, (tx) => auditRepository.list(tx, s.org.id, { from: future }));
    expect(byDate.entries).toEqual([]);
    const paged = await withOrgContext(s.org.id, (tx) => auditRepository.list(tx, s.org.id, { pageSize: 2 }));
    expect([paged.entries.length, paged.hasMore]).toEqual([2, true]);
    const page2 = await withOrgContext(s.org.id, (tx) => auditRepository.list(tx, s.org.id, { pageSize: 2, page: 2 }));
    expect(page2.entries.map((e) => e.action)).toEqual(["EXPENSE_CREATED"]);

    const filters = await withOrgContext(s.org.id, (tx) => auditRepository.filterOptions(tx, s.org.id));
    expect(filters).toEqual({ entityTypes: ["Account", "Expense"], actors: [{ userId: s.user.id, email: s.user.email }] });
  });

  it("muestra el nombre de las cuentas y categorías citadas, nunca el de otra organización", async () => {
    const s = await seedOrg("aud-names");
    const other = await seedOrg("aud-names-other");
    await withOrgContext(s.org.id, (tx) =>
      tx.auditLog.create({
        data: {
          organizationId: s.org.id,
          actorUserId: s.user.id,
          action: "EXPENSE_UPDATED",
          entityType: "Expense",
          entityId: "e1",
          before: { accountId: s.account.id, categoryId: other.food.id },
          after: { accountId: null, categoryId: s.food.id },
        },
      }),
    );
    const { entries } = await withOrgContext(s.org.id, (tx) => auditRepository.list(tx, s.org.id, {}));
    expect(entries[0].changes).toEqual([
      { field: "accountId", before: s.account.name, after: null },
      { field: "categoryId", before: other.food.id, after: s.food.name },
    ]);
  });

  it("no muestra la auditoría de otra organización", async () => {
    const s = await seedOrg("aud-owner");
    const other = await seedOrg("aud-other");
    await seedAudits(s);
    const seen = await withOrgContext(other.org.id, (tx) => auditRepository.list(tx, s.org.id, {}));
    expect(seen.entries).toEqual([]);
  });
});
