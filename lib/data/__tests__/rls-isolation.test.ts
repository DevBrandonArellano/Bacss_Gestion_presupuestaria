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
    const userA = await prisma.user.create({ data: { email: `a-${Date.now()}@test.local`, name: "Test" } });
    const userB = await prisma.user.create({ data: { email: `b-${Date.now()}@test.local`, name: "Test" } });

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

  it("una consulta sin filtro organizationId igual queda acotada a la organización activa", async () => {
    // El filtro explícito de la app (where: { organizationId }) es la barrera
    // principal; este caso prueba la barrera de RLS por sí sola, simulando un
    // bug de la aplicación que olvidó el filtro.
    const userA = await prisma.user.create({ data: { email: `a2-${Date.now()}@test.local`, name: "Test" } });
    const userB = await prisma.user.create({ data: { email: `b2-${Date.now()}@test.local`, name: "Test" } });

    const orgA = await prisma.organization.create({
      data: { name: "Org A2", memberships: { create: { userId: userA.id, role: "OWNER" } } },
    });
    const orgB = await prisma.organization.create({
      data: { name: "Org B2", memberships: { create: { userId: userB.id, role: "OWNER" } } },
    });

    await withOrgContext(orgA.id, (tx) =>
      tx.category.create({ data: { organizationId: orgA.id, name: "Sin filtro de A" } }),
    );

    const seenFromB = await withOrgContext(orgB.id, (tx) => tx.category.findMany());

    expect(seenFromB.some((c) => c.organizationId === orgA.id)).toBe(false);
  });

  it("no se puede insertar una fila de otra organización desde el contexto activo", async () => {
    const userA = await prisma.user.create({ data: { email: `a3-${Date.now()}@test.local`, name: "Test" } });
    const userB = await prisma.user.create({ data: { email: `b3-${Date.now()}@test.local`, name: "Test" } });

    const orgA = await prisma.organization.create({
      data: { name: "Org A3", memberships: { create: { userId: userA.id, role: "OWNER" } } },
    });
    const orgB = await prisma.organization.create({
      data: { name: "Org B3", memberships: { create: { userId: userB.id, role: "OWNER" } } },
    });

    await expect(
      withOrgContext(orgB.id, (tx) =>
        tx.category.create({ data: { organizationId: orgA.id, name: "Inyectada desde B" } }),
      ),
    ).rejects.toThrow();
  });
});
