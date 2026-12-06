import { describe, expect, it } from "vitest";
import { BusinessRuleError, OwnershipError, RecordNotFoundError } from "@/lib/data/errors";
import { categoryRuleRepository, importRepository } from "@/lib/data/repositories/import-repository";
import { withOrgContext } from "@/lib/data/with-org-context";
import { seedOrg, type SeededOrg } from "./fixtures";

const runDbTests = process.env.RUN_DB_TESTS === "true";

const CSV = [
  "Fecha;Concepto;Importe",
  "01/12/2026;Supermercado La Favorita;-45,20",
  "02/12/2026;Pago nómina ACME;1.500,00",
  "03/12/2026;Taxi aeropuerto;-12,00",
  "31/02/2026;Fila rota;-1",
].join("\n");

const mapping = { date: 0, description: 1, amount: 2, hasHeader: true };

function actor(s: SeededOrg) {
  return { organizationId: s.org.id, actorUserId: s.user.id };
}

describe.runIf(runDbTests)("importRepository", () => {
  it("la vista previa marca como duplicado lo que ya está registrado y aplica las reglas de la organización", async () => {
    const s = await seedOrg("import-preview");
    await withOrgContext(s.org.id, async (tx) => {
      await tx.expense.create({
        data: {
          organizationId: s.org.id,
          createdById: s.user.id,
          accountId: s.account.id,
          categoryId: s.food.id,
          amount: 12,
          date: new Date("2026-12-03T00:00:00Z"),
          description: "TAXI  Aeropuerto",
        },
      });
      await categoryRuleRepository.create(tx, { ...actor(s), pattern: "favorita", categoryId: s.food.id });
    });

    const preview = await withOrgContext(s.org.id, (tx) =>
      importRepository.preview(tx, s.org.id, { text: CSV, mapping, signMode: "SIGNED" }),
    );
    expect(preview.rows.map((r) => [r.line, r.status, r.suggestedCategoryId])).toEqual([
      [2, "OK", s.food.id],
      [3, "OK", null],
      [4, "DUPLICATE", null],
      [5, "ERROR", null],
    ]);
  });

  it("importar crea gastos e ingresos (con categoría por regla, elegida o por defecto), omite duplicados y errores, y es repetible sin duplicar", async () => {
    const s = await seedOrg("import-commit");
    await withOrgContext(s.org.id, (tx) =>
      categoryRuleRepository.create(tx, { ...actor(s), pattern: "favorita", categoryId: s.groceries.id }),
    );
    const input = {
      ...actor(s),
      text: CSV,
      mapping,
      signMode: "SIGNED" as const,
      accountId: s.account.id,
      defaultExpenseCategoryId: s.transport.id,
      defaultIncomeCategoryId: s.salary.id,
      categoryOverrides: {},
    };

    const first = await withOrgContext(s.org.id, (tx) => importRepository.commit(tx, input));
    expect(first).toEqual({ imported: 3, duplicates: 0, errors: 1 });
    const second = await withOrgContext(s.org.id, (tx) => importRepository.commit(tx, input));
    expect(second).toEqual({ imported: 0, duplicates: 3, errors: 1 });

    const movements = await withOrgContext(s.org.id, async (tx) => ({
      expenses: await tx.expense.findMany({ where: { organizationId: s.org.id }, orderBy: { date: "asc" } }),
      incomes: await tx.income.findMany({ where: { organizationId: s.org.id } }),
    }));
    // Una regla que apunta a una subcategoría se guarda como categoría padre + subcategoría (así cuenta en el presupuesto).
    expect(movements.expenses.map((e) => [e.description, Number(e.amount), e.categoryId, e.subcategoryId])).toEqual([
      ["Supermercado La Favorita", 45.2, s.food.id, s.groceries.id],
      ["Taxi aeropuerto", 12, s.transport.id, null],
    ]);
    expect(movements.incomes.map((i) => [i.description, Number(i.amount), i.categoryId])).toEqual([
      ["Pago nómina ACME", 1500, s.salary.id],
    ]);
  });

  it("una categoría elegida por fila gana a la regla; sin categoría de ingreso por defecto no se importan ingresos sin regla", async () => {
    const s = await seedOrg("import-override");
    const result = await withOrgContext(s.org.id, (tx) =>
      importRepository.commit(tx, {
        ...actor(s),
        text: CSV,
        mapping,
        signMode: "SIGNED",
        accountId: s.account.id,
        defaultExpenseCategoryId: s.transport.id,
        defaultIncomeCategoryId: null,
        categoryOverrides: { 2: s.food.id },
      }),
    ).catch((error) => error);
    expect(result).toBeInstanceOf(BusinessRuleError);
    expect((result as Error).message).toContain("línea 3");
  });

  it("rechaza archivos demasiado grandes o con demasiadas filas, y una cuenta o categoría de otra organización", async () => {
    const s = await seedOrg("import-limits");
    const other = await seedOrg("import-foreign");
    const tooMany = ["Fecha;Concepto;Importe", ...Array.from({ length: 2001 }, (_, i) => `01/12/2026;Fila ${i};-1`)].join("\n");
    await expect(
      withOrgContext(s.org.id, (tx) => importRepository.preview(tx, s.org.id, { text: tooMany, mapping, signMode: "SIGNED" })),
    ).rejects.toBeInstanceOf(BusinessRuleError);

    const base = {
      ...actor(s),
      text: CSV,
      mapping,
      signMode: "SIGNED" as const,
      defaultIncomeCategoryId: s.salary.id,
      categoryOverrides: {},
    };
    await expect(
      withOrgContext(s.org.id, (tx) =>
        importRepository.commit(tx, { ...base, accountId: other.account.id, defaultExpenseCategoryId: s.food.id }),
      ),
    ).rejects.toBeInstanceOf(OwnershipError);
    await expect(
      withOrgContext(s.org.id, (tx) =>
        importRepository.commit(tx, { ...base, accountId: s.account.id, defaultExpenseCategoryId: other.food.id }),
      ),
    ).rejects.toBeInstanceOf(OwnershipError);
    // Nada quedó a medias: la transacción completa se revirtió.
    expect(await withOrgContext(s.org.id, (tx) => tx.expense.count({ where: { organizationId: s.org.id } }))).toBe(0);
  });

  it("reglas de categoría: crear valida la categoría, otra organización no las ve ni las borra", async () => {
    const s = await seedOrg("rules-owner");
    const other = await seedOrg("rules-intruder");
    await expect(
      withOrgContext(s.org.id, (tx) => categoryRuleRepository.create(tx, { ...actor(s), pattern: "x", categoryId: other.food.id })),
    ).rejects.toBeInstanceOf(OwnershipError);
    const rule = await withOrgContext(s.org.id, (tx) =>
      categoryRuleRepository.create(tx, { ...actor(s), pattern: "  Netflix ", categoryId: s.food.id }),
    );
    expect(rule.matchPattern).toBe("Netflix");

    expect(await withOrgContext(other.org.id, (tx) => categoryRuleRepository.list(tx, other.org.id))).toEqual([]);
    await expect(
      withOrgContext(other.org.id, (tx) => categoryRuleRepository.delete(tx, { ...actor(other), id: rule.id })),
    ).rejects.toBeInstanceOf(RecordNotFoundError);
    await withOrgContext(s.org.id, (tx) => categoryRuleRepository.delete(tx, { ...actor(s), id: rule.id }));
    expect(await withOrgContext(s.org.id, (tx) => categoryRuleRepository.list(tx, s.org.id))).toEqual([]);
  });
});
