import { randomUUID } from "node:crypto";
import { prisma } from "@/lib/data/prisma";
import { withOrgContext } from "@/lib/data/with-org-context";

/**
 * Organización mínima para tests de integración: un usuario OWNER, una cuenta,
 * una categoría de gasto (con subcategoría) y una de ingreso. Todo con nombres
 * únicos para que los tests no choquen entre sí sobre la misma base.
 */
export async function seedOrg(label = "org") {
  const suffix = randomUUID().slice(0, 8);
  const user = await prisma.user.create({ data: { email: `${label}-${suffix}@test.local`, name: "Test" } });
  const org = await prisma.organization.create({
    data: { name: `Org ${label} ${suffix}`, memberships: { create: { userId: user.id, role: "OWNER" } } },
  });

  const data = await withOrgContext(org.id, async (tx) => {
    const account = await tx.account.create({ data: { organizationId: org.id, name: "Banco", type: "BANK" } });
    const account2 = await tx.account.create({ data: { organizationId: org.id, name: "Ahorro", type: "SAVINGS" } });
    const food = await tx.category.create({ data: { organizationId: org.id, name: "Comida", kind: "EXPENSE" } });
    const transport = await tx.category.create({ data: { organizationId: org.id, name: "Transporte", kind: "EXPENSE" } });
    const groceries = await tx.category.create({
      data: { organizationId: org.id, name: "Supermercado", kind: "EXPENSE", parentCategoryId: food.id },
    });
    const salary = await tx.category.create({ data: { organizationId: org.id, name: "Salario", kind: "INCOME" } });
    return { account, account2, food, transport, groceries, salary };
  });

  return { user, org, ...data };
}

export type SeededOrg = Awaited<ReturnType<typeof seedOrg>>;
