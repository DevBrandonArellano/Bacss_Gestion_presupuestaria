import { describe, expect, it } from "vitest";
import { BusinessRuleError, OwnershipError, RecordNotFoundError } from "@/lib/data/errors";
import { recurringRepository } from "@/lib/data/repositories/recurring-repository";
import { withOrgContext } from "@/lib/data/with-org-context";
import { seedOrg, type SeededOrg } from "./fixtures";

const runDbTests = process.env.RUN_DB_TESTS === "true";

const d = (iso: string) => new Date(`${iso}T00:00:00Z`);

function actor(s: SeededOrg) {
  return { organizationId: s.org.id, actorUserId: s.user.id };
}

async function createRent(s: SeededOrg, autoConfirm: boolean, startDate = d("2026-10-31")) {
  return withOrgContext(s.org.id, (tx) =>
    recurringRepository.create(tx, {
      ...actor(s),
      type: "EXPENSE",
      template: { amount: 500, description: "Arriendo", accountId: s.account.id, categoryId: s.food.id, subcategoryId: null },
      frequency: "MONTHLY",
      startDate,
      autoConfirm,
    }),
  );
}

describe.runIf(runDbTests)("recurringRepository", () => {
  it("con confirmación automática genera los gastos vencidos; correrlo dos veces el mismo día no duplica", async () => {
    const s = await seedOrg("rec-auto");
    const rule = await createRent(s, true);

    const first = await withOrgContext(s.org.id, (tx) => recurringRepository.runDue(tx, s.org.id, d("2026-12-06")));
    expect(first).toEqual({ generated: 2, confirmed: 2, pending: 0 });
    const second = await withOrgContext(s.org.id, (tx) => recurringRepository.runDue(tx, s.org.id, d("2026-12-06")));
    expect(second).toEqual({ generated: 0, confirmed: 0, pending: 0 });

    const expenses = await withOrgContext(s.org.id, (tx) =>
      tx.expense.findMany({ where: { recurringRuleId: rule.id }, orderBy: { date: "asc" } }),
    );
    expect(expenses.map((e) => [e.date.toISOString().slice(0, 10), Number(e.amount), e.description])).toEqual([
      ["2026-10-31", 500, "Arriendo"],
      ["2026-11-30", 500, "Arriendo"],
    ]);
    const stored = await withOrgContext(s.org.id, (tx) => tx.recurringRule.findUniqueOrThrow({ where: { id: rule.id } }));
    expect(stored.nextRunDate.toISOString().slice(0, 10)).toBe("2026-12-31");
  });

  it("aunque nextRunDate quede desfasado (dos corridas concurrentes), la unicidad (regla, fecha) evita el duplicado", async () => {
    const s = await seedOrg("rec-race");
    const rule = await createRent(s, true);
    await withOrgContext(s.org.id, (tx) => recurringRepository.runDue(tx, s.org.id, d("2026-11-01")));
    // Simula una corrida que leyó la regla antes de que la anterior la avanzara.
    await withOrgContext(s.org.id, (tx) => tx.recurringRule.update({ where: { id: rule.id }, data: { nextRunDate: d("2026-10-31") } }));
    const again = await withOrgContext(s.org.id, (tx) => recurringRepository.runDue(tx, s.org.id, d("2026-11-01")));
    expect(again.generated).toBe(0);
    expect(await withOrgContext(s.org.id, (tx) => tx.expense.count({ where: { recurringRuleId: rule.id } }))).toBe(1);
  });

  it("sin confirmación automática queda pendiente; confirmar crea el gasto (con monto ajustado) y omitir no crea nada", async () => {
    const s = await seedOrg("rec-pending");
    const rule = await createRent(s, false);
    const result = await withOrgContext(s.org.id, (tx) => recurringRepository.runDue(tx, s.org.id, d("2026-12-06")));
    expect(result).toEqual({ generated: 2, confirmed: 0, pending: 2 });

    const pending = await withOrgContext(s.org.id, (tx) => recurringRepository.listPending(tx, s.org.id));
    expect(pending.map((p) => p.dueDate.toISOString().slice(0, 10))).toEqual(["2026-10-31", "2026-11-30"]);
    expect(pending[0]).toMatchObject({ description: "Arriendo", amount: 500, type: "EXPENSE" });

    await withOrgContext(s.org.id, (tx) => recurringRepository.confirm(tx, { ...actor(s), id: pending[0].id, amount: 520 }));
    await withOrgContext(s.org.id, (tx) => recurringRepository.skip(tx, { ...actor(s), id: pending[1].id }));
    // Confirmar dos veces no crea otro gasto.
    await expect(
      withOrgContext(s.org.id, (tx) => recurringRepository.confirm(tx, { ...actor(s), id: pending[0].id, amount: null })),
    ).rejects.toBeInstanceOf(BusinessRuleError);

    const expenses = await withOrgContext(s.org.id, (tx) => tx.expense.findMany({ where: { recurringRuleId: rule.id } }));
    expect(expenses.map((e) => Number(e.amount))).toEqual([520]);
    expect(await withOrgContext(s.org.id, (tx) => recurringRepository.listPending(tx, s.org.id))).toEqual([]);
  });

  it("si la cuenta de la plantilla se archivó, la ocurrencia automática queda pendiente en vez de perderse", async () => {
    const s = await seedOrg("rec-archived");
    await createRent(s, true);
    await withOrgContext(s.org.id, (tx) => tx.account.update({ where: { id: s.account.id }, data: { isArchived: true } }));
    const result = await withOrgContext(s.org.id, (tx) => recurringRepository.runDue(tx, s.org.id, d("2026-11-01")));
    expect(result).toEqual({ generated: 1, confirmed: 0, pending: 1 });
  });

  it("pausar detiene la generación; crear valida las referencias de la plantilla", async () => {
    const s = await seedOrg("rec-pause");
    const other = await seedOrg("rec-foreign");
    const rule = await createRent(s, true);
    await withOrgContext(s.org.id, (tx) => recurringRepository.setActive(tx, { ...actor(s), id: rule.id }, false));
    expect(await withOrgContext(s.org.id, (tx) => recurringRepository.runDue(tx, s.org.id, d("2026-12-06")))).toEqual({
      generated: 0,
      confirmed: 0,
      pending: 0,
    });

    await expect(
      withOrgContext(s.org.id, (tx) =>
        recurringRepository.create(tx, {
          ...actor(s),
          type: "EXPENSE",
          template: { amount: 10, description: "X", accountId: other.account.id, categoryId: s.food.id, subcategoryId: null },
          frequency: "WEEKLY",
          startDate: d("2026-12-01"),
          autoConfirm: true,
        }),
      ),
    ).rejects.toBeInstanceOf(OwnershipError);
  });

  it("otra organización no ve, no pausa, no borra ni confirma", async () => {
    const s = await seedOrg("rec-owner");
    const other = await seedOrg("rec-intruder");
    const rule = await createRent(s, false);
    await withOrgContext(s.org.id, (tx) => recurringRepository.runDue(tx, s.org.id, d("2026-11-01")));
    const [occurrence] = await withOrgContext(s.org.id, (tx) => recurringRepository.listPending(tx, s.org.id));

    expect(await withOrgContext(other.org.id, (tx) => recurringRepository.list(tx, other.org.id))).toEqual([]);
    expect(await withOrgContext(other.org.id, (tx) => recurringRepository.listPending(tx, other.org.id))).toEqual([]);
    for (const attempt of [
      () => withOrgContext(other.org.id, (tx) => recurringRepository.setActive(tx, { ...actor(other), id: rule.id }, false)),
      () => withOrgContext(other.org.id, (tx) => recurringRepository.delete(tx, { ...actor(other), id: rule.id })),
      () => withOrgContext(other.org.id, (tx) => recurringRepository.confirm(tx, { ...actor(other), id: occurrence.id, amount: null })),
      () => withOrgContext(other.org.id, (tx) => recurringRepository.skip(tx, { ...actor(other), id: occurrence.id })),
    ]) {
      await expect(attempt()).rejects.toBeInstanceOf(RecordNotFoundError);
    }
  });
});
