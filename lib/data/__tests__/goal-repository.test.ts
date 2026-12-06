import { describe, expect, it } from "vitest";
import { BusinessRuleError, RecordNotFoundError } from "@/lib/data/errors";
import { goalRepository } from "@/lib/data/repositories/goal-repository";
import { withOrgContext } from "@/lib/data/with-org-context";
import { seedOrg, type SeededOrg } from "./fixtures";

const runDbTests = process.env.RUN_DB_TESTS === "true";

const today = new Date(Date.UTC(new Date().getFullYear(), new Date().getMonth(), new Date().getDate()));
const daysAgo = (n: number) => new Date(today.getTime() - n * 86_400_000);

function ref(s: SeededOrg) {
  return { organizationId: s.org.id, actorUserId: s.user.id };
}

async function createGoal(s: SeededOrg, overrides: Partial<{ name: string; targetAmount: number; initialAmount: number }> = {}) {
  return withOrgContext(s.org.id, (tx) =>
    goalRepository.create(tx, {
      ...ref(s),
      name: overrides.name ?? "Fondo de emergencia",
      targetAmount: overrides.targetAmount ?? 1000,
      targetDate: null,
      priority: "HIGH",
      initialAmount: overrides.initialAmount ?? 0,
    }),
  );
}

describe.runIf(runDbTests)("goalRepository", () => {
  it("crear con monto inicial registra un aporte y lo audita; la lista trae el progreso calculado", async () => {
    const s = await seedOrg("goal-create");
    const goal = await createGoal(s, { initialAmount: 250 });

    const [listed] = await withOrgContext(s.org.id, (tx) => goalRepository.list(tx, s.org.id, today));
    expect(listed.id).toBe(goal.id);
    expect(listed.currentAmount).toBe(250);
    expect(listed.progress.percent).toBe(25);
    expect(listed.progress.status).toBe("NO_DATE");
    // Lo ya ahorrado al crear no es ritmo de ahorro.
    expect(listed.progress.monthlyPaceCents).toBe(0);
    const [opening] = await withOrgContext(s.org.id, (tx) => tx.goalContribution.findMany({ where: { goalId: goal.id } }));
    expect(opening.isOpening).toBe(true);

    const audits = await withOrgContext(s.org.id, (tx) =>
      tx.auditLog.findMany({ where: { entityId: goal.id }, select: { action: true } }),
    );
    expect(audits.map((a) => a.action)).toEqual(["GOAL_CREATED"]);
  });

  it("aportes y retiros mueven currentAmount en la misma transacción; no se puede retirar más de lo ahorrado", async () => {
    const s = await seedOrg("goal-contrib");
    const goal = await createGoal(s);

    await withOrgContext(s.org.id, (tx) =>
      goalRepository.addContribution(tx, { ...ref(s), goalId: goal.id, amount: 300, date: daysAgo(10), note: "Quincena" }),
    );
    const withdrawal = await withOrgContext(s.org.id, (tx) =>
      goalRepository.addContribution(tx, { ...ref(s), goalId: goal.id, amount: -100, date: daysAgo(2), note: null }),
    );
    await expect(
      withOrgContext(s.org.id, (tx) =>
        goalRepository.addContribution(tx, { ...ref(s), goalId: goal.id, amount: -500, date: today, note: null }),
      ),
    ).rejects.toBeInstanceOf(BusinessRuleError);

    const detail = await withOrgContext(s.org.id, (tx) => goalRepository.getWithHistory(tx, s.org.id, goal.id, today));
    expect(detail.currentAmount).toBe(200);
    expect(detail.contributions.map((c) => c.amount)).toEqual([-100, 300]);

    // Borrar el retiro devuelve el saldo.
    await withOrgContext(s.org.id, (tx) => goalRepository.deleteContribution(tx, { ...ref(s), id: withdrawal.id }));
    const after = await withOrgContext(s.org.id, (tx) => goalRepository.getWithHistory(tx, s.org.id, goal.id, today));
    expect(after.currentAmount).toBe(300);
  });

  it("borrar un aporte que dejaría la meta en negativo se rechaza", async () => {
    const s = await seedOrg("goal-negative");
    const goal = await createGoal(s);
    const deposit = await withOrgContext(s.org.id, (tx) =>
      goalRepository.addContribution(tx, { ...ref(s), goalId: goal.id, amount: 100, date: daysAgo(5), note: null }),
    );
    await withOrgContext(s.org.id, (tx) =>
      goalRepository.addContribution(tx, { ...ref(s), goalId: goal.id, amount: -80, date: daysAgo(1), note: null }),
    );
    await expect(
      withOrgContext(s.org.id, (tx) => goalRepository.deleteContribution(tx, { ...ref(s), id: deposit.id })),
    ).rejects.toBeInstanceOf(BusinessRuleError);
  });

  it("editar y borrar quedan auditados; borrar elimina su historial", async () => {
    const s = await seedOrg("goal-edit");
    const goal = await createGoal(s, { initialAmount: 50 });
    await withOrgContext(s.org.id, (tx) =>
      goalRepository.update(tx, { ...ref(s), id: goal.id, name: "Viaje", targetAmount: 2000, targetDate: null, priority: "LOW" }),
    );
    await withOrgContext(s.org.id, (tx) => goalRepository.delete(tx, { ...ref(s), id: goal.id }));

    const state = await withOrgContext(s.org.id, async (tx) => ({
      goals: await tx.financialGoal.count({ where: { id: goal.id } }),
      contributions: await tx.goalContribution.count({ where: { goalId: goal.id } }),
      audits: (await tx.auditLog.findMany({ where: { entityId: goal.id }, orderBy: { createdAt: "asc" } })).map((a) => a.action),
    }));
    expect(state).toEqual({ goals: 0, contributions: 0, audits: ["GOAL_CREATED", "GOAL_UPDATED", "GOAL_DELETED"] });
  });

  it("otra organización no ve, no aporta, no edita ni borra la meta", async () => {
    const s = await seedOrg("goal-owner");
    const other = await seedOrg("goal-intruder");
    const goal = await createGoal(s, { initialAmount: 100 });

    expect(await withOrgContext(other.org.id, (tx) => goalRepository.list(tx, other.org.id, today))).toEqual([]);
    await expect(
      withOrgContext(other.org.id, (tx) =>
        goalRepository.addContribution(tx, { ...ref(other), goalId: goal.id, amount: 10, date: today, note: null }),
      ),
    ).rejects.toBeInstanceOf(RecordNotFoundError);
    await expect(
      withOrgContext(other.org.id, (tx) =>
        goalRepository.update(tx, { ...ref(other), id: goal.id, name: "X", targetAmount: 1, targetDate: null, priority: "LOW" }),
      ),
    ).rejects.toBeInstanceOf(RecordNotFoundError);
    await expect(withOrgContext(other.org.id, (tx) => goalRepository.delete(tx, { ...ref(other), id: goal.id }))).rejects.toBeInstanceOf(
      RecordNotFoundError,
    );
    const [contribution] = await withOrgContext(s.org.id, (tx) => tx.goalContribution.findMany({ where: { goalId: goal.id } }));
    await expect(
      withOrgContext(other.org.id, (tx) => goalRepository.deleteContribution(tx, { ...ref(other), id: contribution.id })),
    ).rejects.toBeInstanceOf(RecordNotFoundError);
  });
});
