import { describe, expect, it } from "vitest";
import { prisma } from "@/lib/data/prisma";
import {
  ReallocationCrossBudgetError,
  ReallocationExceedsAvailableError,
  reallocationRepository,
} from "@/lib/data/repositories/reallocation-repository";
import { withOrgContext } from "@/lib/data/with-org-context";

// Test de integración contra la DB real (mismo patrón que dashboard-repository.test.ts).
const runDbTests = process.env.RUN_DB_TESTS === "true";

describe.runIf(runDbTests)("reallocationRepository.apply", () => {
  async function seedBudgetWithTwoAllocations() {
    const user = await prisma.user.create({ data: { email: `realloc-${Date.now()}@test.local`, name: "Test" } });
    const org = await prisma.organization.create({
      data: { name: "Org Reallocation", memberships: { create: { userId: user.id, role: "OWNER" } } },
    });

    return withOrgContext(org.id, async (tx) => {
      const risky = await tx.category.create({ data: { organizationId: org.id, name: "Alimentación", kind: "EXPENSE" } });
      const donor = await tx.category.create({ data: { organizationId: org.id, name: "Entretenimiento", kind: "EXPENSE" } });

      const budget = await tx.budget.create({
        data: {
          organizationId: org.id,
          name: "Mes actual",
          periodType: "MONTHLY",
          startDate: new Date("2026-08-01"),
          endDate: new Date("2026-08-31"),
          totalAmount: 1200,
          allowFlexible: false,
          allocations: {
            create: [
              { categoryId: risky.id, amount: 500, allocationType: "FIXED" },
              { categoryId: donor.id, amount: 700, allocationType: "FIXED" },
            ],
          },
        },
        include: { allocations: true },
      });

      const riskyAllocation = budget.allocations.find((a) => a.categoryId === risky.id)!;
      const donorAllocation = budget.allocations.find((a) => a.categoryId === donor.id)!;

      return { user, org, budget, riskyAllocation, donorAllocation };
    });
  }

  it("mueve el monto entre asignaciones y registra BudgetReallocation + AuditLog", async () => {
    const { user, org, riskyAllocation, donorAllocation } = await seedBudgetWithTwoAllocations();

    const result = await withOrgContext(org.id, (tx) =>
      reallocationRepository.apply(tx, {
        organizationId: org.id,
        requestedById: user.id,
        fromAllocationId: donorAllocation.id,
        toAllocationId: riskyAllocation.id,
        amount: 100,
        reason: "Redistribución aplicada desde recomendación del sistema.",
      }),
    );

    expect(Number(result.from.amount)).toBe(600);
    expect(Number(result.to.amount)).toBe(600);
    expect(Number(result.reallocation.amount)).toBe(100);

    const auditLog = await withOrgContext(org.id, (tx) =>
      tx.auditLog.findFirst({ where: { entityType: "BudgetReallocation", entityId: result.reallocation.id } }),
    );
    expect(auditLog).not.toBeNull();
    expect(auditLog?.action).toBe("BUDGET_REALLOCATION_APPLIED");
    expect(auditLog?.before).toEqual({ fromAmount: 700, toAmount: 500 });
    expect(auditLog?.after).toEqual({ fromAmount: 600, toAmount: 600 });
  });

  it("rechaza un monto mayor al que la categoría donante tiene asignado", async () => {
    const { user, org, riskyAllocation, donorAllocation } = await seedBudgetWithTwoAllocations();

    await expect(
      withOrgContext(org.id, (tx) =>
        reallocationRepository.apply(tx, {
          organizationId: org.id,
          requestedById: user.id,
          fromAllocationId: donorAllocation.id,
          toAllocationId: riskyAllocation.id,
          amount: 800,
          reason: "test",
        }),
      ),
    ).rejects.toBeInstanceOf(ReallocationExceedsAvailableError);
  });

  it("rechaza un monto que supera el disponible real (asignado − gastado) de la donante, aunque no supere lo asignado", async () => {
    const { user, org, riskyAllocation, donorAllocation } = await seedBudgetWithTwoAllocations();

    await withOrgContext(org.id, async (tx) => {
      const account = await tx.account.create({ data: { organizationId: org.id, name: "Efectivo", type: "CASH" } });
      await tx.expense.create({
        data: {
          organizationId: org.id,
          createdById: user.id,
          accountId: account.id,
          categoryId: donorAllocation.categoryId,
          amount: 300,
          date: new Date("2026-08-15"),
          description: "Gasto que reduce el disponible real de la donante",
          expenseType: "VARIABLE",
        },
      });
    });

    // Donante: asignado 700, gastado 300 → disponible real 400. Se pide 500
    // (menor a lo asignado, pero mayor al disponible real) — debe rechazarse.
    await expect(
      withOrgContext(org.id, (tx) =>
        reallocationRepository.apply(tx, {
          organizationId: org.id,
          requestedById: user.id,
          fromAllocationId: donorAllocation.id,
          toAllocationId: riskyAllocation.id,
          amount: 500,
          reason: "test",
        }),
      ),
    ).rejects.toBeInstanceOf(ReallocationExceedsAvailableError);
  });

  it("rechaza redistribuir entre asignaciones de presupuestos distintos", async () => {
    const { user, org, donorAllocation } = await seedBudgetWithTwoAllocations();

    const otherAllocationId = await withOrgContext(org.id, async (tx) => {
      const category = await tx.category.create({ data: { organizationId: org.id, name: "Otra", kind: "EXPENSE" } });
      const otherBudget = await tx.budget.create({
        data: {
          organizationId: org.id,
          name: "Otro presupuesto",
          periodType: "MONTHLY",
          startDate: new Date("2026-09-01"),
          endDate: new Date("2026-09-30"),
          totalAmount: 300,
          allowFlexible: false,
          allocations: { create: { categoryId: category.id, amount: 300, allocationType: "FIXED" } },
        },
        include: { allocations: true },
      });
      return otherBudget.allocations[0].id;
    });

    await expect(
      withOrgContext(org.id, (tx) =>
        reallocationRepository.apply(tx, {
          organizationId: org.id,
          requestedById: user.id,
          fromAllocationId: donorAllocation.id,
          toAllocationId: otherAllocationId,
          amount: 50,
          reason: "test",
        }),
      ),
    ).rejects.toBeInstanceOf(ReallocationCrossBudgetError);
  });
});
