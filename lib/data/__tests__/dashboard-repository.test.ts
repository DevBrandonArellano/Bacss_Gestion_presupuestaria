import { describe, expect, it } from "vitest";
import { prisma } from "@/lib/data/prisma";
import { getDashboardSummary } from "@/lib/data/repositories/dashboard-repository";
import { withOrgContext } from "@/lib/data/with-org-context";

// Test de integración contra la DB real (igual que rls-isolation.test.ts).
const runDbTests = process.env.RUN_DB_TESTS === "true";

describe.runIf(runDbTests)("getDashboardSummary", () => {
  it("agrupa el gasto de una subcategoría bajo la categoría padre en una sola agregación", async () => {
    const user = await prisma.user.create({ data: { email: `dash-${Date.now()}@test.local`, name: "Test" } });
    const org = await prisma.organization.create({
      data: { name: "Org Dashboard", memberships: { create: { userId: user.id, role: "OWNER" } } },
    });

    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0);

    const summary = await withOrgContext(org.id, async (tx) => {
      const account = await tx.account.create({ data: { organizationId: org.id, name: "Efectivo", type: "CASH" } });
      const category = await tx.category.create({
        data: { organizationId: org.id, name: "Alimentación", kind: "EXPENSE" },
      });
      const subcategory = await tx.category.create({
        data: { organizationId: org.id, name: "Restaurantes", kind: "EXPENSE", parentCategoryId: category.id },
      });

      await tx.budget.create({
        data: {
          organizationId: org.id,
          name: "Mes actual",
          periodType: "MONTHLY",
          startDate: startOfMonth,
          endDate: endOfMonth,
          totalAmount: 500,
          allowFlexible: false,
          allocations: { create: { categoryId: category.id, amount: 200, allocationType: "FIXED" } },
        },
      });

      // Gasto directo en la categoría padre.
      await tx.expense.create({
        data: {
          organizationId: org.id,
          createdById: user.id,
          accountId: account.id,
          categoryId: category.id,
          amount: 30,
          date: now,
          description: "Supermercado",
          expenseType: "VARIABLE",
        },
      });

      // Gasto en la subcategoría — expense-repository.create siempre guarda
      // categoryId = padre además de subcategoryId = hijo (ver esa función),
      // así que agrupar por categoryId ya lo incluye sin un segundo groupBy.
      await tx.expense.create({
        data: {
          organizationId: org.id,
          createdById: user.id,
          accountId: account.id,
          categoryId: category.id,
          subcategoryId: subcategory.id,
          amount: 20,
          date: now,
          description: "Cena",
          expenseType: "VARIABLE",
        },
      });

      return getDashboardSummary(tx, org.id);
    });

    expect(summary.categories).toHaveLength(1);
    expect(summary.categories[0].spent).toBe(50);
    expect(summary.totalSpent).toBe(50);
  });
});
