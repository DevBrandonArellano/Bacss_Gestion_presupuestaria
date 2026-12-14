import { describe, expect, it } from "vitest";
import { BusinessRuleError, RecordNotFoundError } from "@/lib/data/errors";
import { CategoryHasUsageError, categoryRepository } from "@/lib/data/repositories/category-repository";
import { withOrgContext } from "@/lib/data/with-org-context";
import { seedOrg, type SeededOrg } from "./fixtures";

const runDbTests = process.env.RUN_DB_TESTS === "true";
const ref = (s: SeededOrg) => ({ organizationId: s.org.id, actorUserId: s.user.id });
const auditsOf = (s: SeededOrg, entityId: string) =>
  withOrgContext(s.org.id, (tx) => tx.auditLog.findMany({ where: { entityId }, select: { action: true, after: true }, orderBy: { createdAt: "asc" } }));

describe.runIf(runDbTests)("categoryRepository", () => {
  it("crear (categoría y subcategoría) queda auditado; no hay tercer nivel ni padres de otra organización", async () => {
    const s = await seedOrg("cat-create");
    const other = await seedOrg("cat-other");
    const created = await withOrgContext(s.org.id, (tx) => categoryRepository.create(tx, { ...ref(s), name: "Salud", kind: "EXPENSE" }));
    expect(await auditsOf(s, created.id)).toEqual([{ action: "CATEGORY_CREATED", after: { name: "Salud", kind: "EXPENSE", parentCategoryId: null } }]);

    await expect(
      withOrgContext(s.org.id, (tx) => categoryRepository.create(tx, { ...ref(s), name: "X", kind: "EXPENSE", parentCategoryId: s.groceries.id })),
    ).rejects.toBeInstanceOf(BusinessRuleError);
    await expect(
      withOrgContext(s.org.id, (tx) => categoryRepository.create(tx, { ...ref(s), name: "X", kind: "EXPENSE", parentCategoryId: other.food.id })),
    ).rejects.toBeInstanceOf(RecordNotFoundError);
  });

  it("desactivar pide confirmación si tiene uso, queda auditado, y no toca categorías ajenas", async () => {
    const s = await seedOrg("cat-deact");
    const other = await seedOrg("cat-deact-other");
    await withOrgContext(s.org.id, (tx) =>
      tx.expense.create({
        data: { organizationId: s.org.id, createdById: s.user.id, accountId: s.account.id, categoryId: s.food.id, amount: 5, date: new Date(), description: "Pan", expenseType: "VARIABLE" },
      }),
    );
    await expect(withOrgContext(s.org.id, (tx) => categoryRepository.deactivate(tx, { ...ref(s), categoryId: s.food.id }))).rejects.toBeInstanceOf(
      CategoryHasUsageError,
    );
    await withOrgContext(s.org.id, (tx) => categoryRepository.deactivate(tx, { ...ref(s), categoryId: s.food.id, force: true }));
    expect((await auditsOf(s, s.food.id)).map((a) => a.action)).toEqual(["CATEGORY_DEACTIVATED"]);

    await expect(
      withOrgContext(s.org.id, (tx) => categoryRepository.deactivate(tx, { ...ref(s), categoryId: other.transport.id })),
    ).rejects.toBeInstanceOf(RecordNotFoundError);
  });
});
