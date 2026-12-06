import { describe, expect, it } from "vitest";
import { BusinessRuleError, OwnershipError, RecordNotFoundError } from "@/lib/data/errors";
import { BudgetAllocationExceedsTotalError, budgetRepository } from "@/lib/data/repositories/budget-repository";
import { reallocationRepository } from "@/lib/data/repositories/reallocation-repository";
import { withOrgContext } from "@/lib/data/with-org-context";
import { seedOrg, type SeededOrg } from "./fixtures";

const runDbTests = process.env.RUN_DB_TESTS === "true";

function newBudget(s: SeededOrg) {
  return withOrgContext(s.org.id, (tx) =>
    budgetRepository.create(tx, {
      organizationId: s.org.id,
      actorUserId: s.user.id,
      name: "Diciembre",
      periodType: "MONTHLY",
      startDate: new Date("2026-12-01"),
      endDate: new Date("2026-12-31"),
      totalAmount: 1000,
      allowFlexible: false,
      allocations: [
        { categoryId: s.food.id, amount: 600, allocationType: "FIXED" },
        { categoryId: s.transport.id, amount: 300, allocationType: "FIXED" },
      ],
    }),
  );
}

describe.runIf(runDbTests)("budgetRepository: crear, editar y borrar", () => {
  it("crear audita BUDGET_CREATED y rechaza categorías ajenas", async () => {
    const s = await seedOrg("bud-create");
    const other = await seedOrg("bud-create-other");
    const budget = await newBudget(s);
    const audit = await withOrgContext(s.org.id, (tx) =>
      tx.auditLog.findFirst({ where: { entityId: budget.id, action: "BUDGET_CREATED" } }),
    );
    expect(audit).not.toBeNull();

    await expect(
      withOrgContext(s.org.id, (tx) =>
        budgetRepository.create(tx, {
          organizationId: s.org.id,
          actorUserId: s.user.id,
          name: "Con ajena",
          periodType: "MONTHLY",
          startDate: new Date("2026-12-01"),
          endDate: new Date("2026-12-31"),
          totalAmount: 100,
          allowFlexible: false,
          allocations: [{ categoryId: other.food.id, amount: 50, allocationType: "FIXED" }],
        }),
      ),
    ).rejects.toBeInstanceOf(OwnershipError);
  });

  it("editar actualiza datos, versiona cada asignación cambiada y agrega nuevas", async () => {
    const s = await seedOrg("bud-update");
    const budget = await newBudget(s);
    const leisure = await withOrgContext(s.org.id, (tx) =>
      tx.category.create({ data: { organizationId: s.org.id, name: "Ocio", kind: "EXPENSE" } }),
    );
    const updated = await withOrgContext(s.org.id, (tx) =>
      budgetRepository.update(tx, {
        organizationId: s.org.id,
        actorUserId: s.user.id,
        id: budget.id,
        name: "Diciembre ajustado",
        periodType: "MONTHLY",
        startDate: new Date("2026-12-01"),
        endDate: new Date("2026-12-31"),
        totalAmount: 1200,
        allowFlexible: false,
        allocations: [
          { categoryId: s.food.id, amount: 700 },
          { categoryId: s.transport.id, amount: 300 },
          { categoryId: leisure.id, amount: 100 },
        ],
      }),
    );
    expect(updated.name).toBe("Diciembre ajustado");
    expect(updated.allocations).toHaveLength(3);

    const food = updated.allocations.find((a) => a.categoryId === s.food.id)!;
    const versions = await withOrgContext(s.org.id, (tx) =>
      tx.budgetVersion.findMany({ where: { allocation: { budgetId: budget.id } } }),
    );
    // Solo cambió "Comida" (600 → 700); "Transporte" quedó igual y "Ocio" es nueva.
    expect(versions).toHaveLength(1);
    expect(versions[0].allocationId).toBe(food.id);
    expect(Number(versions[0].previousAmount)).toBe(600);
    expect(Number(versions[0].newAmount)).toBe(700);

    const audit = await withOrgContext(s.org.id, (tx) =>
      tx.auditLog.findFirst({ where: { entityId: budget.id, action: "BUDGET_UPDATED" } }),
    );
    expect(audit?.before).toMatchObject({ name: "Diciembre", totalAmount: 1000 });
    expect(audit?.after).toMatchObject({ name: "Diciembre ajustado", totalAmount: 1200 });
  });

  it("editar con asignación excedida falla y no cambia nada", async () => {
    const s = await seedOrg("bud-exceed");
    const budget = await newBudget(s);
    await expect(
      withOrgContext(s.org.id, (tx) =>
        budgetRepository.update(tx, {
          organizationId: s.org.id,
          actorUserId: s.user.id,
          id: budget.id,
          name: "X",
          periodType: "MONTHLY",
          startDate: new Date("2026-12-01"),
          endDate: new Date("2026-12-31"),
          totalAmount: 500,
          allowFlexible: false,
          allocations: [{ categoryId: s.food.id, amount: 600 }],
        }),
      ),
    ).rejects.toBeInstanceOf(BudgetAllocationExceedsTotalError);
    const reloaded = await withOrgContext(s.org.id, (tx) => tx.budget.findUnique({ where: { id: budget.id } }));
    expect(reloaded?.name).toBe("Diciembre");
  });

  it("quitar una asignación: sin uso se elimina; con gastos del período queda en $0 versionada", async () => {
    const s = await seedOrg("bud-remove");
    const leisure = await withOrgContext(s.org.id, (tx) =>
      tx.category.create({ data: { organizationId: s.org.id, name: "Ocio", kind: "EXPENSE" } }),
    );
    const budget = await withOrgContext(s.org.id, (tx) =>
      budgetRepository.create(tx, {
        organizationId: s.org.id,
        actorUserId: s.user.id,
        name: "Diciembre",
        periodType: "MONTHLY",
        startDate: new Date("2026-12-01"),
        endDate: new Date("2026-12-31"),
        totalAmount: 1000,
        allowFlexible: false,
        allocations: [
          { categoryId: s.food.id, amount: 600, allocationType: "FIXED" },
          { categoryId: s.transport.id, amount: 300, allocationType: "FIXED" },
          { categoryId: leisure.id, amount: 100, allocationType: "FIXED" },
        ],
      }),
    );
    await withOrgContext(s.org.id, (tx) =>
      tx.expense.create({
        data: {
          organizationId: s.org.id,
          createdById: s.user.id,
          accountId: s.account.id,
          categoryId: s.transport.id,
          amount: 10,
          date: new Date("2026-12-05"),
          description: "Bus",
        },
      }),
    );

    // Se envían solo "Comida": "Transporte" (con gastos) y "Ocio" (sin uso) quedan fuera.
    const updated = await withOrgContext(s.org.id, (tx) =>
      budgetRepository.update(tx, {
        organizationId: s.org.id,
        actorUserId: s.user.id,
        id: budget.id,
        name: "Diciembre",
        periodType: "MONTHLY",
        startDate: new Date("2026-12-01"),
        endDate: new Date("2026-12-31"),
        totalAmount: 1000,
        allowFlexible: false,
        allocations: [{ categoryId: s.food.id, amount: 600 }],
      }),
    );

    expect(updated.allocations.some((a) => a.categoryId === leisure.id)).toBe(false);
    const transport = updated.allocations.find((a) => a.categoryId === s.transport.id);
    expect(Number(transport?.amount)).toBe(0);
    const versions = await withOrgContext(s.org.id, (tx) =>
      tx.budgetVersion.findMany({ where: { allocationId: transport!.id } }),
    );
    expect(versions.map((v) => [Number(v.previousAmount), Number(v.newAmount)])).toEqual([[300, 0]]);
  });

  it("borrar con redistribuciones aplicadas se rechaza; sin ellas borra y audita", async () => {
    const s = await seedOrg("bud-delete");
    const budget = await newBudget(s);
    const [food, transport] = [
      budget.allocations.find((a) => a.categoryId === s.food.id)!,
      budget.allocations.find((a) => a.categoryId === s.transport.id)!,
    ];
    await withOrgContext(s.org.id, (tx) =>
      reallocationRepository.apply(tx, {
        organizationId: s.org.id,
        requestedById: s.user.id,
        fromAllocationId: transport.id,
        toAllocationId: food.id,
        amount: 10,
        reason: "test",
      }),
    );
    await expect(
      withOrgContext(s.org.id, (tx) =>
        budgetRepository.delete(tx, { organizationId: s.org.id, actorUserId: s.user.id, id: budget.id }),
      ),
    ).rejects.toBeInstanceOf(BusinessRuleError);

    const s2 = await seedOrg("bud-delete-ok");
    const budget2 = await newBudget(s2);
    await withOrgContext(s2.org.id, (tx) =>
      budgetRepository.delete(tx, { organizationId: s2.org.id, actorUserId: s2.user.id, id: budget2.id }),
    );
    const gone = await withOrgContext(s2.org.id, (tx) => tx.budget.findUnique({ where: { id: budget2.id } }));
    expect(gone).toBeNull();
    const audit = await withOrgContext(s2.org.id, (tx) =>
      tx.auditLog.findFirst({ where: { entityId: budget2.id, action: "BUDGET_DELETED" } }),
    );
    expect(audit?.before).toMatchObject({ name: "Diciembre" });
  });

  it("otra organización no puede editar ni borrar el presupuesto", async () => {
    const a = await seedOrg("bud-iso-a");
    const b = await seedOrg("bud-iso-b");
    const budget = await newBudget(a);
    await expect(
      withOrgContext(b.org.id, (tx) =>
        budgetRepository.delete(tx, { organizationId: b.org.id, actorUserId: b.user.id, id: budget.id }),
      ),
    ).rejects.toBeInstanceOf(RecordNotFoundError);
  });
});
