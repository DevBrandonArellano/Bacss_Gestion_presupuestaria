import { describe, expect, it } from "vitest";
import { BusinessRuleError, OwnershipError, RecordNotFoundError } from "@/lib/data/errors";
import { accountRepository } from "@/lib/data/repositories/account-repository";
import { expenseRepository } from "@/lib/data/repositories/expense-repository";
import { incomeRepository } from "@/lib/data/repositories/income-repository";
import { transferRepository } from "@/lib/data/repositories/transfer-repository";
import { withOrgContext } from "@/lib/data/with-org-context";
import { seedOrg, type SeededOrg } from "./fixtures";

const runDbTests = process.env.RUN_DB_TESTS === "true";

async function seedMovements(s: SeededOrg) {
  await withOrgContext(s.org.id, async (tx) => {
    await tx.account.update({ where: { id: s.account.id }, data: { openingBalance: 100 } });
    await incomeRepository.create(tx, {
      organizationId: s.org.id,
      createdById: s.user.id,
      accountId: s.account.id,
      categoryId: s.salary.id,
      amount: 1000,
      date: new Date("2026-12-01"),
      description: "Sueldo",
    });
    await expenseRepository.create(tx, {
      organizationId: s.org.id,
      createdById: s.user.id,
      accountId: s.account.id,
      categoryId: s.food.id,
      subcategoryId: null,
      amount: 45.5,
      date: new Date("2026-12-02"),
      description: "Mercado",
      expenseType: "VARIABLE",
    });
    await transferRepository.create(tx, {
      organizationId: s.org.id,
      actorUserId: s.user.id,
      fromAccountId: s.account.id,
      toAccountId: s.account2.id,
      amount: 300,
      date: new Date("2026-12-03"),
    });
  });
}

describe.runIf(runDbTests)("accountRepository: saldos, libro mayor y archivado", () => {
  it("calcula el saldo de cada cuenta con apertura, ingresos, gastos y transferencias", async () => {
    const s = await seedOrg("acc-balance");
    await seedMovements(s);
    const accounts = await withOrgContext(s.org.id, (tx) => accountRepository.listWithBalances(tx, s.org.id));
    const byName = Object.fromEntries(accounts.map((a) => [a.name, a.balance]));
    expect(byName).toEqual({ Ahorro: 30_000, Banco: 10_000 + 100_000 - 4_550 - 30_000 });
  });

  it("el libro mayor lista los movimientos de la cuenta con saldo corrido", async () => {
    const s = await seedOrg("acc-ledger");
    await seedMovements(s);
    const ledger = await withOrgContext(s.org.id, (tx) => accountRepository.getLedger(tx, s.org.id, s.account.id));
    expect(ledger.balance).toBe(75_450);
    expect(ledger.entries.map((e) => [e.kind, e.signedAmount, e.balanceAfter])).toEqual([
      ["TRANSFER_OUT", -30_000, 75_450],
      ["EXPENSE", -4_550, 105_450],
      ["INCOME", 100_000, 110_000],
    ]);
    expect(ledger.entries[0]).toMatchObject({ kind: "TRANSFER_OUT", label: "Ahorro" });
  });

  it("crear guarda el saldo inicial (en tarjetas, la deuda como negativo) y lo audita", async () => {
    const s = await seedOrg("acc-create");
    const card = await withOrgContext(s.org.id, (tx) =>
      accountRepository.create(tx, {
        organizationId: s.org.id,
        actorUserId: s.user.id,
        name: "Visa",
        type: "CREDIT_CARD",
        creditLimit: 1000,
        openingBalance: -250,
      }),
    );
    expect(Number(card.openingBalance)).toBe(-250);
    const audit = await withOrgContext(s.org.id, (tx) =>
      tx.auditLog.findFirst({ where: { entityId: card.id, action: "ACCOUNT_CREATED" } }),
    );
    expect(audit?.after).toMatchObject({ name: "Visa", openingBalance: -250 });
  });

  it("no se archiva una cuenta con saldo; con saldo 0 se archiva, sale de la lista activa y se restaura", async () => {
    const s = await seedOrg("acc-archive");
    await seedMovements(s);
    await expect(
      withOrgContext(s.org.id, (tx) =>
        accountRepository.archive(tx, { organizationId: s.org.id, actorUserId: s.user.id, id: s.account.id }),
      ),
    ).rejects.toBeInstanceOf(BusinessRuleError);

    const empty = await withOrgContext(s.org.id, (tx) =>
      tx.account.create({ data: { organizationId: s.org.id, name: "Vacía", type: "CASH" } }),
    );
    await withOrgContext(s.org.id, (tx) =>
      accountRepository.archive(tx, { organizationId: s.org.id, actorUserId: s.user.id, id: empty.id }),
    );
    const active = await withOrgContext(s.org.id, (tx) => accountRepository.listOptions(tx, s.org.id));
    expect(active.some((a) => a.id === empty.id)).toBe(false);

    await withOrgContext(s.org.id, (tx) =>
      accountRepository.restore(tx, { organizationId: s.org.id, actorUserId: s.user.id, id: empty.id }),
    );
    const actions = await withOrgContext(s.org.id, (tx) =>
      tx.auditLog.findMany({ where: { entityId: empty.id }, orderBy: { createdAt: "asc" }, select: { action: true } }),
    );
    expect(actions.map((a) => a.action)).toEqual(["ACCOUNT_ARCHIVED", "ACCOUNT_RESTORED"]);
  });

  it("los movimientos de una cuenta archivada no se pueden editar ni eliminar", async () => {
    const s = await seedOrg("acc-frozen");
    const { expense, income } = await withOrgContext(s.org.id, async (tx) => {
      const expense = await expenseRepository.create(tx, {
        organizationId: s.org.id,
        createdById: s.user.id,
        accountId: s.account.id,
        categoryId: s.food.id,
        subcategoryId: null,
        amount: 10,
        date: new Date("2026-12-02"),
        description: "Café",
        expenseType: "VARIABLE",
      });
      const income = await incomeRepository.create(tx, {
        organizationId: s.org.id,
        createdById: s.user.id,
        accountId: s.account.id,
        categoryId: s.salary.id,
        amount: 10,
        date: new Date("2026-12-02"),
        description: "Reembolso",
      });
      return { expense, income };
    });
    // Saldo 0 (10 − 10) ⇒ se puede archivar.
    await withOrgContext(s.org.id, (tx) =>
      accountRepository.archive(tx, { organizationId: s.org.id, actorUserId: s.user.id, id: s.account.id }),
    );
    await expect(
      withOrgContext(s.org.id, (tx) =>
        expenseRepository.delete(tx, { organizationId: s.org.id, actorUserId: s.user.id, id: expense.id }),
      ),
    ).rejects.toBeInstanceOf(BusinessRuleError);
    await expect(
      withOrgContext(s.org.id, (tx) =>
        incomeRepository.update(tx, {
          organizationId: s.org.id,
          actorUserId: s.user.id,
          id: income.id,
          accountId: s.account2.id,
          categoryId: s.salary.id,
          amount: 10,
          date: new Date("2026-12-02"),
          description: "Reembolso",
        }),
      ),
    ).rejects.toBeInstanceOf(BusinessRuleError);
    // Y no se registran movimientos nuevos en ella.
    await expect(
      withOrgContext(s.org.id, (tx) =>
        expenseRepository.create(tx, {
          organizationId: s.org.id,
          createdById: s.user.id,
          accountId: s.account.id,
          categoryId: s.food.id,
          subcategoryId: null,
          amount: 1,
          date: new Date("2026-12-03"),
          description: "Nuevo",
          expenseType: "VARIABLE",
        }),
      ),
    ).rejects.toBeInstanceOf(OwnershipError);
  });

  it("otra organización no puede ver el libro mayor ni archivar la cuenta", async () => {
    const a = await seedOrg("acc-iso-a");
    const b = await seedOrg("acc-iso-b");
    await expect(
      withOrgContext(b.org.id, (tx) => accountRepository.getLedger(tx, b.org.id, a.account.id)),
    ).rejects.toBeInstanceOf(RecordNotFoundError);
    await expect(
      withOrgContext(b.org.id, (tx) =>
        accountRepository.archive(tx, { organizationId: b.org.id, actorUserId: b.user.id, id: a.account.id }),
      ),
    ).rejects.toBeInstanceOf(RecordNotFoundError);
  });
});
