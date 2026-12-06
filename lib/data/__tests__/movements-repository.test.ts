import { describe, expect, it } from "vitest";
import { RecordNotFoundError, OwnershipError } from "@/lib/data/errors";
import { expenseRepository } from "@/lib/data/repositories/expense-repository";
import { incomeRepository } from "@/lib/data/repositories/income-repository";
import { transferRepository } from "@/lib/data/repositories/transfer-repository";
import { withOrgContext } from "@/lib/data/with-org-context";
import { seedOrg, type SeededOrg } from "./fixtures";

const runDbTests = process.env.RUN_DB_TESTS === "true";

function newExpense(s: SeededOrg, overrides: Partial<Parameters<typeof expenseRepository.create>[1]> = {}) {
  return withOrgContext(s.org.id, (tx) =>
    expenseRepository.create(tx, {
      organizationId: s.org.id,
      createdById: s.user.id,
      accountId: s.account.id,
      categoryId: s.food.id,
      subcategoryId: null,
      amount: 40,
      date: new Date("2026-12-02"),
      description: "Almuerzo",
      expenseType: "VARIABLE",
      ...overrides,
    }),
  );
}

describe.runIf(runDbTests)("expenseRepository: crear, editar y borrar", () => {
  it("crear audita EXPENSE_CREATED", async () => {
    const s = await seedOrg("exp-create");
    const expense = await newExpense(s);
    const audit = await withOrgContext(s.org.id, (tx) =>
      tx.auditLog.findFirst({ where: { entityId: expense.id, action: "EXPENSE_CREATED" } }),
    );
    expect(audit?.actorUserId).toBe(s.user.id);
  });

  it("rechaza crear con una cuenta o categoría de otra organización", async () => {
    const a = await seedOrg("exp-own-a");
    const b = await seedOrg("exp-own-b");
    await expect(newExpense(a, { accountId: b.account.id })).rejects.toBeInstanceOf(OwnershipError);
    await expect(newExpense(a, { categoryId: b.food.id })).rejects.toBeInstanceOf(OwnershipError);
  });

  it("editar cambia los campos y audita before/after", async () => {
    const s = await seedOrg("exp-update");
    const expense = await newExpense(s);
    const updated = await withOrgContext(s.org.id, (tx) =>
      expenseRepository.update(tx, {
        organizationId: s.org.id,
        actorUserId: s.user.id,
        id: expense.id,
        accountId: s.account2.id,
        categoryId: s.food.id,
        subcategoryId: s.groceries.id,
        amount: 55.5,
        date: new Date("2026-12-03"),
        description: "Almuerzo editado",
        expenseType: "FIXED",
      }),
    );
    expect(Number(updated.amount)).toBe(55.5);
    expect(updated.subcategoryId).toBe(s.groceries.id);
    const audit = await withOrgContext(s.org.id, (tx) =>
      tx.auditLog.findFirst({ where: { entityId: expense.id, action: "EXPENSE_UPDATED" } }),
    );
    expect(audit?.before).toMatchObject({ amount: 40, description: "Almuerzo" });
    expect(audit?.after).toMatchObject({ amount: 55.5, description: "Almuerzo editado" });
  });

  it("otra organización no puede editar ni borrar el gasto", async () => {
    const a = await seedOrg("exp-iso-a");
    const b = await seedOrg("exp-iso-b");
    const expense = await newExpense(a);
    await expect(
      withOrgContext(b.org.id, (tx) =>
        expenseRepository.delete(tx, { organizationId: b.org.id, actorUserId: b.user.id, id: expense.id }),
      ),
    ).rejects.toBeInstanceOf(RecordNotFoundError);
    const still = await withOrgContext(a.org.id, (tx) => tx.expense.findUnique({ where: { id: expense.id } }));
    expect(still).not.toBeNull();
  });

  it("borrar elimina y audita EXPENSE_DELETED con el estado previo", async () => {
    const s = await seedOrg("exp-delete");
    const expense = await newExpense(s);
    await withOrgContext(s.org.id, (tx) =>
      expenseRepository.delete(tx, { organizationId: s.org.id, actorUserId: s.user.id, id: expense.id }),
    );
    const gone = await withOrgContext(s.org.id, (tx) => tx.expense.findUnique({ where: { id: expense.id } }));
    expect(gone).toBeNull();
    const audit = await withOrgContext(s.org.id, (tx) =>
      tx.auditLog.findFirst({ where: { entityId: expense.id, action: "EXPENSE_DELETED" } }),
    );
    expect(audit?.before).toMatchObject({ amount: 40 });
  });
});

describe.runIf(runDbTests)("incomeRepository: crear, editar y borrar", () => {
  it("edita, borra y audita; rechaza categoría de gasto", async () => {
    const s = await seedOrg("inc");
    const income = await withOrgContext(s.org.id, (tx) =>
      incomeRepository.create(tx, {
        organizationId: s.org.id,
        createdById: s.user.id,
        accountId: s.account.id,
        categoryId: s.salary.id,
        amount: 1000,
        date: new Date("2026-12-01"),
        description: "Sueldo",
      }),
    );
    await expect(
      withOrgContext(s.org.id, (tx) =>
        incomeRepository.update(tx, {
          organizationId: s.org.id,
          actorUserId: s.user.id,
          id: income.id,
          accountId: s.account.id,
          categoryId: s.food.id,
          amount: 1000,
          date: new Date("2026-12-01"),
          description: "Sueldo",
        }),
      ),
    ).rejects.toBeInstanceOf(OwnershipError);

    const updated = await withOrgContext(s.org.id, (tx) =>
      incomeRepository.update(tx, {
        organizationId: s.org.id,
        actorUserId: s.user.id,
        id: income.id,
        accountId: s.account2.id,
        categoryId: s.salary.id,
        amount: 1200,
        date: new Date("2026-12-01"),
        description: "Sueldo + bono",
      }),
    );
    expect(Number(updated.amount)).toBe(1200);

    await withOrgContext(s.org.id, (tx) =>
      incomeRepository.delete(tx, { organizationId: s.org.id, actorUserId: s.user.id, id: income.id }),
    );
    const actions = await withOrgContext(s.org.id, (tx) =>
      tx.auditLog.findMany({ where: { entityId: income.id }, orderBy: { createdAt: "asc" } }),
    );
    expect(actions.map((a) => a.action)).toEqual(["INCOME_CREATED", "INCOME_UPDATED", "INCOME_DELETED"]);
  });
});

describe.runIf(runDbTests)("transferRepository: crear, editar y borrar", () => {
  it("edita, borra y audita; rechaza misma cuenta y cuentas ajenas", async () => {
    const s = await seedOrg("trf");
    const other = await seedOrg("trf-other");
    const transfer = await withOrgContext(s.org.id, (tx) =>
      transferRepository.create(tx, {
        organizationId: s.org.id,
        actorUserId: s.user.id,
        fromAccountId: s.account.id,
        toAccountId: s.account2.id,
        amount: 300,
        date: new Date("2026-12-01"),
      }),
    );

    const base = { organizationId: s.org.id, actorUserId: s.user.id, id: transfer.id, date: new Date("2026-12-02") };
    await expect(
      withOrgContext(s.org.id, (tx) =>
        transferRepository.update(tx, { ...base, fromAccountId: s.account.id, toAccountId: s.account.id, amount: 1 }),
      ),
    ).rejects.toThrow("La cuenta de origen y destino no pueden ser la misma.");
    await expect(
      withOrgContext(s.org.id, (tx) =>
        transferRepository.update(tx, { ...base, fromAccountId: s.account.id, toAccountId: other.account.id, amount: 1 }),
      ),
    ).rejects.toBeInstanceOf(OwnershipError);

    const updated = await withOrgContext(s.org.id, (tx) =>
      transferRepository.update(tx, { ...base, fromAccountId: s.account2.id, toAccountId: s.account.id, amount: 150 }),
    );
    expect(updated.fromAccountId).toBe(s.account2.id);

    await withOrgContext(s.org.id, (tx) =>
      transferRepository.delete(tx, { organizationId: s.org.id, actorUserId: s.user.id, id: transfer.id }),
    );
    const actions = await withOrgContext(s.org.id, (tx) =>
      tx.auditLog.findMany({ where: { entityId: transfer.id }, orderBy: { createdAt: "asc" } }),
    );
    expect(actions.map((a) => a.action)).toEqual(["TRANSFER_CREATED", "TRANSFER_UPDATED", "TRANSFER_DELETED"]);
  });
});
