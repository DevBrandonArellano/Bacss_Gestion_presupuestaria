import { describe, expect, it } from "vitest";
import { forecastRepository } from "@/lib/data/repositories/forecast-repository";
import { withOrgContext } from "@/lib/data/with-org-context";
import { seedOrg } from "./fixtures";

const runDbTests = process.env.RUN_DB_TESTS === "true";
const d = (iso: string) => new Date(`${iso}T00:00:00Z`);
const today = d("2026-12-06");

describe.runIf(runDbTests)("forecastRepository.base", () => {
  it("arma saldo, reglas, pendientes, promedio variable (sin lo generado por reglas) y metas, solo de la organización", async () => {
    const s = await seedOrg("fc-base");
    const other = await seedOrg("fc-other");
    await withOrgContext(s.org.id, async (tx) => {
      const common = { organizationId: s.org.id, createdById: s.user.id, accountId: s.account.id };
      await tx.account.update({ where: { id: s.account.id }, data: { openingBalance: 1000 } });
      const rule = await tx.recurringRule.create({
        data: {
          organizationId: s.org.id,
          createdById: s.user.id,
          type: "EXPENSE",
          frequency: "MONTHLY",
          startDate: d("2026-11-10"),
          nextRunDate: d("2026-12-10"),
          templateData: { amount: 300, description: "Arriendo", accountId: s.account.id, categoryId: s.food.id, subcategoryId: null },
        },
      });
      await tx.recurringRule.create({
        data: {
          organizationId: s.org.id,
          createdById: s.user.id,
          type: "INCOME",
          frequency: "MONTHLY",
          startDate: d("2026-12-01"),
          nextRunDate: d("2027-01-01"),
          isActive: false,
          templateData: { amount: 999, description: "Pausada", accountId: s.account.id, categoryId: s.salary.id },
        },
      });
      await tx.recurringOccurrence.create({ data: { organizationId: s.org.id, ruleId: rule.id, dueDate: d("2026-12-01") } });
      // Lo generado por la regla no es "variable"; lo demás sí (incluida una subcategoría, bajo su padre).
      await tx.expense.create({ data: { ...common, categoryId: s.food.id, amount: 300, date: d("2026-11-10"), description: "Arriendo nov", expenseType: "FIXED", recurringRuleId: rule.id } });
      await tx.expense.create({ data: { ...common, categoryId: s.food.id, subcategoryId: s.groceries.id, amount: 60, date: d("2026-11-20"), description: "Súper", expenseType: "VARIABLE" } });
      await tx.expense.create({ data: { ...common, categoryId: s.transport.id, amount: 30, date: d("2026-12-01"), description: "Taxi", expenseType: "VARIABLE" } });
      await tx.expense.create({ data: { ...common, categoryId: s.transport.id, amount: 999, date: d("2026-01-01"), description: "Fuera de la ventana", expenseType: "VARIABLE" } });
      await tx.income.create({ data: { ...common, categoryId: s.salary.id, amount: 900, date: d("2026-11-15"), description: "Sueldo" } });
      await tx.financialGoal.create({ data: { organizationId: s.org.id, name: "Viaje", targetAmount: 500, currentAmount: 100, targetDate: d("2027-06-01") } });
      await tx.financialGoal.create({ data: { organizationId: s.org.id, name: "Cumplida", targetAmount: 50, currentAmount: 50 } });
    });

    const base = await withOrgContext(s.org.id, (tx) => forecastRepository.base(tx, s.org.id, today));
    expect(base.today).toEqual(today);
    // 1000 apertura − 300 − 60 − 30 − 999 + 900 = 511
    expect(base.startBalanceCents).toBe(51_100);
    expect(base.recurring).toEqual([
      { type: "EXPENSE", amountCents: 30_000, frequency: "MONTHLY", startDate: d("2026-11-10"), nextRunDate: d("2026-12-10"), categoryId: s.food.id },
    ]);
    expect(base.pending).toEqual([{ type: "EXPENSE", amountCents: 30_000 }]);
    // Hay movimientos de hace más de 90 días: la ventana es completa (90 días) y el de enero queda fuera.
    expect(base.variable).toEqual({ historyDays: 90, incomeCents: 90_000, expenseByCategory: { [s.food.id]: 6_000, [s.transport.id]: 3_000 } });
    expect(base.goals).toEqual([{ id: expect.any(String), name: "Viaje", remainingCents: 40_000, targetDate: d("2027-06-01") }]);

    const empty = await withOrgContext(other.org.id, (tx) => forecastRepository.base(tx, other.org.id, today));
    expect(empty).toMatchObject({ startBalanceCents: 0, recurring: [], pending: [], goals: [], variable: { incomeCents: 0, expenseByCategory: {} } });
  });

  it("con poca historia, la ventana empieza en el primer movimiento", async () => {
    const s = await seedOrg("fc-young");
    await withOrgContext(s.org.id, (tx) =>
      tx.expense.create({
        data: { organizationId: s.org.id, createdById: s.user.id, accountId: s.account.id, categoryId: s.food.id, amount: 10, date: d("2026-11-27"), description: "Pan", expenseType: "VARIABLE" },
      }),
    );
    const base = await withOrgContext(s.org.id, (tx) => forecastRepository.base(tx, s.org.id, today));
    expect(base.variable.historyDays).toBe(10); // 27 nov → 6 dic, inclusive
  });
});
