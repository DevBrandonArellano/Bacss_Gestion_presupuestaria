import { describe, expect, it } from "vitest";
import { prisma } from "@/lib/data/prisma";
import { withOrgContext } from "@/lib/data/with-org-context";

// Test de integración: requiere una base de datos Postgres real con las
// migraciones y `prisma/rls-policies.sql` aplicados, y que DATABASE_URL use
// un rol SIN BYPASSRLS (ver nota en rls-policies.sql). Se activa solo con
// RUN_DB_TESTS=true para no romper `npm run test` sin base de datos.
const runDbTests = process.env.RUN_DB_TESTS === "true";

describe.runIf(runDbTests)("aislamiento RLS entre organizaciones", () => {
  it("una organización no puede leer categorías de otra organización", async () => {
    const userA = await prisma.user.create({ data: { email: `a-${Date.now()}@test.local` } });
    const userB = await prisma.user.create({ data: { email: `b-${Date.now()}@test.local` } });

    const orgA = await prisma.organization.create({
      data: { name: "Org A", memberships: { create: { userId: userA.id, role: "OWNER" } } },
    });
    const orgB = await prisma.organization.create({
      data: { name: "Org B", memberships: { create: { userId: userB.id, role: "OWNER" } } },
    });

    await withOrgContext(orgA.id, (tx) =>
      tx.category.create({ data: { organizationId: orgA.id, name: "Solo de A" } }),
    );

    const seenFromB = await withOrgContext(orgB.id, (tx) =>
      tx.category.findMany({ where: { organizationId: orgA.id } }),
    );

    expect(seenFromB).toHaveLength(0);
  });
});
