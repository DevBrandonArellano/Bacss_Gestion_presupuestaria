import { describe, expect, it } from "vitest";
import { reportRepository } from "@/lib/data/repositories/report-repository";
import { withOrgContext } from "@/lib/data/with-org-context";
import { seedOrg, type SeededOrg } from "./fixtures";

const runDbTests = process.env.RUN_DB_TESTS === "true";
const d = (iso: string) => new Date(`${iso}T00:00:00.000Z`);

async function seedMovements(s: SeededOrg) {
  await withOrgContext(s.org.id, async (tx) => {
    const expense = (amount: number, date: string, accountId: string, categoryId: string, subcategoryId: string | null, description: string) =>
      tx.expense.create({
        data: { organizationId: s.org.id, createdById: s.user.id, accountId, categoryId, subcategoryId, amount, date: d(date), description, expenseType: "VARIABLE" },
      });
    await expense(40, "2026-11-10", s.account.id, s.food.id, s.groceries.id, "Super");
    await expense(15.5, "2026-12-02", s.account2.id, s.transport.id, null, "Bus");
    await expense(99, "2026-09-30", s.account.id, s.food.id, null, "Fuera de rango");
    await tx.expense.create({
      data: { organizationId: s.org.id, createdById: s.user.id, accountId: s.account2.id, categoryId: s.transport.id, amount: 1, date: new Date("2026-12-02T18:30:00.000Z"), description: "Taxi con hora", expenseType: "VARIABLE" },
    });
    await expense(7, "2026-12-03", s.account.id, s.food.id, null, "Día siguiente");
    await tx.income.create({
      data: { organizationId: s.org.id, createdById: s.user.id, accountId: s.account.id, categoryId: s.salary.id, amount: 1000, date: d("2026-12-01"), description: "Nómina" },
    });
  });
}

describe.runIf(runDbTests)("reportRepository", () => {
  it("agrega el período pedido (incluye todo el último día, aunque el movimiento tenga hora) y lista los movimientos ordenados por fecha", async () => {
    const s = await seedOrg("rep-basic");
    await seedMovements(s);
    const result = await withOrgContext(s.org.id, (tx) => reportRepository.build(tx, s.org.id, { from: d("2026-10-01"), to: d("2026-12-02") }));
    expect(result.report.totals).toEqual({ incomeCents: 100_000, expenseCents: 5_650, netCents: 94_350, count: 4 });
    expect(result.movements.map((m) => m.description)).toEqual(["Super", "Nómina", "Bus", "Taxi con hora"]);
    // Una subcategoría se informa bajo su categoría padre, con el detalle aparte.
    expect(result.movements[0]).toMatchObject({ categoryName: "Comida", subcategoryName: "Supermercado" });
    expect(result.report.byCategory.find((c) => c.categoryId === s.food.id)?.cents).toBe(4_000);
  });

  it("filtra por cuenta y por categoría (una categoría incluye sus subcategorías)", async () => {
    const s = await seedOrg("rep-filter");
    await seedMovements(s);
    const range = { from: d("2026-10-01"), to: d("2026-12-31") };
    const byAccount = await withOrgContext(s.org.id, (tx) => reportRepository.build(tx, s.org.id, { ...range, accountId: s.account2.id }));
    expect(byAccount.movements.map((m) => m.description)).toEqual(["Bus", "Taxi con hora"]);
    const byCategory = await withOrgContext(s.org.id, (tx) => reportRepository.build(tx, s.org.id, { ...range, categoryId: s.food.id }));
    expect(byCategory.movements.map((m) => m.description)).toEqual(["Super", "Día siguiente"]);
    const bySub = await withOrgContext(s.org.id, (tx) => reportRepository.build(tx, s.org.id, { ...range, categoryId: s.groceries.id }));
    expect(bySub.movements.map((m) => m.description)).toEqual(["Super"]);
  });

  it("no mezcla organizaciones", async () => {
    const s = await seedOrg("rep-owner");
    const other = await seedOrg("rep-other");
    await seedMovements(s);
    const result = await withOrgContext(other.org.id, (tx) =>
      reportRepository.build(tx, other.org.id, { from: d("2026-01-01"), to: d("2026-12-31"), accountId: s.account.id }),
    );
    expect(result.movements).toEqual([]);
  });
});
