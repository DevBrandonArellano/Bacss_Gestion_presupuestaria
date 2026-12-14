import { describe, expect, it } from "vitest";
import { BusinessRuleError, RecordNotFoundError } from "@/lib/data/errors";
import { scenarioRepository } from "@/lib/data/repositories/scenario-repository";
import { withOrgContext } from "@/lib/data/with-org-context";
import { seedOrg, type SeededOrg } from "./fixtures";

const runDbTests = process.env.RUN_DB_TESTS === "true";

function ref(s: SeededOrg) {
  return { organizationId: s.org.id, actorUserId: s.user.id };
}

/** Presupuesto del mes en curso: Comida 200 con 180 gastados (90 %, en riesgo). */
async function seedBudget(s: SeededOrg) {
  const now = new Date();
  await withOrgContext(s.org.id, async (tx) => {
    await tx.budget.create({
      data: {
        organizationId: s.org.id,
        name: "Mes actual",
        periodType: "MONTHLY",
        startDate: new Date(now.getFullYear(), now.getMonth(), 1),
        endDate: new Date(now.getFullYear(), now.getMonth() + 1, 0),
        totalAmount: 500,
        allowFlexible: false,
        allocations: { create: { categoryId: s.food.id, amount: 200, allocationType: "FIXED" } },
      },
    });
    await tx.expense.create({
      data: {
        organizationId: s.org.id,
        createdById: s.user.id,
        accountId: s.account.id,
        categoryId: s.food.id,
        amount: 180,
        date: now,
        description: "Super",
        expenseType: "VARIABLE",
      },
    });
  });
}

describe.runIf(runDbTests)("scenarioRepository", () => {
  it("sin presupuesto activo no hay base y crear un escenario se rechaza", async () => {
    const s = await seedOrg("scn-nobudget");
    expect(await withOrgContext(s.org.id, (tx) => scenarioRepository.currentBase(tx, s.org.id))).toBeNull();
    await expect(
      withOrgContext(s.org.id, (tx) =>
        scenarioRepository.create(tx, { ...ref(s), name: "X", adjustments: { incomeDeltaCents: 0, categories: {} } }),
      ),
    ).rejects.toBeInstanceOf(BusinessRuleError);
  });

  it("guarda base, ajustes y resultado; lo audita; y lo compara con la realidad actual", async () => {
    const s = await seedOrg("scn-create");
    await seedBudget(s);
    const base = await withOrgContext(s.org.id, (tx) => scenarioRepository.currentBase(tx, s.org.id));
    expect(base?.categories).toEqual([{ categoryId: s.food.id, name: "Comida", budgetedCents: 20_000, spentCents: 18_000 }]);

    const created = await withOrgContext(s.org.id, (tx) =>
      scenarioRepository.create(tx, {
        ...ref(s),
        name: "  Recorte de comida  ",
        adjustments: { incomeDeltaCents: 0, categories: { [s.food.id]: { budgetPercent: -20, extraSpendCents: 0 }, ghost: { budgetPercent: 5, extraSpendCents: 0 } } },
      }),
    );
    expect(created.name).toBe("Recorte de comida");

    const detail = await withOrgContext(s.org.id, (tx) => scenarioRepository.get(tx, s.org.id, created.id));
    // Las categorías ajenas al presupuesto no se guardan.
    expect(Object.keys(detail.adjustments.categories)).toEqual([s.food.id]);
    expect(detail.saved.categories[0].scenario.status).toBe("EXCEEDED");
    expect(detail.saved.categories[0].base.status).toBe("RISK");
    expect(detail.current?.categories[0].base.spentCents).toBe(18_000);

    const [listed] = await withOrgContext(s.org.id, (tx) => scenarioRepository.list(tx, s.org.id));
    expect(listed).toMatchObject({ id: created.id, name: "Recorte de comida", exceededCount: 1 });

    const audits = await withOrgContext(s.org.id, (tx) => tx.auditLog.findMany({ where: { entityId: created.id }, select: { action: true } }));
    expect(audits.map((a) => a.action)).toEqual(["SCENARIO_CREATED"]);
  });

  it("otra organización no puede ver ni borrar el escenario; el dueño sí lo borra y queda auditado", async () => {
    const s = await seedOrg("scn-owner");
    const other = await seedOrg("scn-other");
    await seedBudget(s);
    const created = await withOrgContext(s.org.id, (tx) =>
      scenarioRepository.create(tx, { ...ref(s), name: "Mío", adjustments: { incomeDeltaCents: 10_000, categories: {} } }),
    );

    await expect(withOrgContext(other.org.id, (tx) => scenarioRepository.get(tx, other.org.id, created.id))).rejects.toBeInstanceOf(
      RecordNotFoundError,
    );
    await expect(
      withOrgContext(other.org.id, (tx) => scenarioRepository.delete(tx, { ...ref(other), id: created.id })),
    ).rejects.toBeInstanceOf(RecordNotFoundError);

    await withOrgContext(s.org.id, (tx) => scenarioRepository.delete(tx, { ...ref(s), id: created.id }));
    expect(await withOrgContext(s.org.id, (tx) => scenarioRepository.list(tx, s.org.id))).toEqual([]);
    const audits = await withOrgContext(s.org.id, (tx) => tx.auditLog.findMany({ where: { entityId: created.id }, select: { action: true } }));
    expect(audits.map((a) => a.action).sort()).toEqual(["SCENARIO_CREATED", "SCENARIO_DELETED"]);
  });
});
