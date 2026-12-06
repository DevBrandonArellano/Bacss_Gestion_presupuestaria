import type { AllocationType, Budget, Budget2CategoryAllocation, BudgetPeriodType } from "@prisma/client";
import { validateAllocations } from "@/lib/core/budget-engine";
import { fromCents, toCents, type Cents } from "@/lib/core/money";
import { recordAudit } from "@/lib/data/audit";
import { BusinessRuleError, OwnershipError, RecordNotFoundError } from "@/lib/data/errors";
import type { TransactionClient } from "@/lib/data/with-org-context";

export interface CreateBudgetAllocationInput {
  categoryId: string;
  /** Monto en dólares (no centavos) — se canonicaliza internamente. */
  amount: number;
  allocationType: AllocationType;
}

interface BudgetFields {
  name: string;
  periodType: BudgetPeriodType;
  startDate: Date;
  endDate: Date;
  totalAmount: number;
  allowFlexible: boolean;
}

export interface CreateBudgetInput extends BudgetFields {
  organizationId: string;
  actorUserId: string;
  allocations: CreateBudgetAllocationInput[];
}

export interface UpdateBudgetInput extends BudgetFields {
  organizationId: string;
  actorUserId: string;
  id: string;
  /** Estado final deseado: las categorías ausentes se quitan (si se puede). */
  allocations: { categoryId: string; amount: number }[];
}

export interface DeleteBudgetInput {
  organizationId: string;
  actorUserId: string;
  id: string;
}

export class BudgetAllocationExceedsTotalError extends BusinessRuleError {
  constructor(public readonly excessCents: Cents) {
    super(
      `El presupuesto asignado supera el presupuesto global en $${fromCents(excessCents).toFixed(2)}.`,
    );
    this.name = "BudgetAllocationExceedsTotalError";
  }
}

type BudgetWithAllocations = Budget & { allocations: (Budget2CategoryAllocation & { category: { name: string } })[] };

function snapshot(budget: BudgetWithAllocations) {
  return {
    name: budget.name,
    periodType: budget.periodType,
    startDate: budget.startDate.toISOString(),
    endDate: budget.endDate.toISOString(),
    totalAmount: Number(budget.totalAmount),
    allowFlexible: budget.allowFlexible,
    allocations: budget.allocations.map((a) => ({ category: a.category.name, amount: Number(a.amount) })),
  };
}

function assertValidFields(fields: BudgetFields, allocationAmounts: number[]): Cents[] {
  if (fields.endDate <= fields.startDate) {
    throw new BusinessRuleError("La fecha final debe ser posterior a la inicial.");
  }
  const allocationCents = allocationAmounts.map((amount) => toCents(amount));
  const validation = validateAllocations({
    totalBudget: toCents(fields.totalAmount),
    allocations: allocationCents,
    allowFlexible: fields.allowFlexible,
  });
  if (!validation.isValid) throw new BudgetAllocationExceedsTotalError(validation.excess);
  return allocationCents;
}

/** Solo categorías de gasto de primer nivel: los gastos de subcategorías suman en su padre. */
async function assertAllocatableCategories(tx: TransactionClient, organizationId: string, categoryIds: string[]) {
  if (new Set(categoryIds).size !== categoryIds.length) {
    throw new BusinessRuleError("Una categoría aparece más de una vez en las asignaciones.");
  }
  const found = await tx.category.findMany({
    where: { id: { in: categoryIds }, organizationId, kind: "EXPENSE", parentCategoryId: null },
    select: { id: true },
  });
  if (found.length !== categoryIds.length) {
    throw new OwnershipError("Alguna categoría asignada no existe o no es una categoría de gasto principal.");
  }
}

async function findOwned(tx: TransactionClient, organizationId: string, id: string) {
  const budget = await tx.budget.findFirst({
    where: { id, organizationId },
    include: { allocations: { include: { category: true } } },
  });
  if (!budget) throw new RecordNotFoundError("el presupuesto");
  return budget;
}

const withAllocations = { allocations: { include: { category: true }, orderBy: { createdAt: "asc" as const } } };

export const budgetRepository = {
  async create(tx: TransactionClient, input: CreateBudgetInput) {
    const allocationCents = assertValidFields(input, input.allocations.map((a) => a.amount));
    await assertAllocatableCategories(tx, input.organizationId, input.allocations.map((a) => a.categoryId));

    const budget = await tx.budget.create({
      data: {
        organizationId: input.organizationId,
        name: input.name,
        periodType: input.periodType,
        startDate: input.startDate,
        endDate: input.endDate,
        totalAmount: fromCents(toCents(input.totalAmount)),
        allowFlexible: input.allowFlexible,
        allocations: {
          create: input.allocations.map((allocation, index) => ({
            categoryId: allocation.categoryId,
            amount: fromCents(allocationCents[index]),
            allocationType: allocation.allocationType,
          })),
        },
      },
      include: withAllocations,
    });

    await recordAudit(tx, {
      organizationId: input.organizationId,
      actorUserId: input.actorUserId,
      action: "BUDGET_CREATED",
      entityType: "Budget",
      entityId: budget.id,
      after: snapshot(budget),
    });
    return budget;
  },

  async update(tx: TransactionClient, input: UpdateBudgetInput) {
    const before = await findOwned(tx, input.organizationId, input.id);
    const allocationCents = assertValidFields(input, input.allocations.map((a) => a.amount));
    await assertAllocatableCategories(tx, input.organizationId, input.allocations.map((a) => a.categoryId));

    const desired = new Map(input.allocations.map((a, i) => [a.categoryId, allocationCents[i]]));

    // Una asignación ausente se elimina si no tiene uso. Si tiene gastos en el
    // período o redistribuciones (historial auditado), se conserva en $0 —
    // borrarla haría desaparecer esos gastos del seguimiento del presupuesto.
    const removable: string[] = [];
    for (const allocation of before.allocations.filter((a) => !desired.has(a.categoryId))) {
      const [reallocations, spent] = await Promise.all([
        tx.budgetReallocation.count({ where: { OR: [{ fromId: allocation.id }, { toId: allocation.id }] } }),
        tx.expense.count({
          where: {
            organizationId: input.organizationId,
            categoryId: allocation.categoryId,
            date: { gte: input.startDate, lte: input.endDate },
          },
        }),
      ]);
      if (reallocations > 0 || spent > 0) desired.set(allocation.categoryId, 0);
      else removable.push(allocation.id);
    }

    await tx.budget.update({
      where: { id: before.id },
      data: {
        name: input.name,
        periodType: input.periodType,
        startDate: input.startDate,
        endDate: input.endDate,
        totalAmount: fromCents(toCents(input.totalAmount)),
        allowFlexible: input.allowFlexible,
      },
    });

    if (removable.length > 0) {
      await tx.budget2CategoryAllocation.deleteMany({ where: { id: { in: removable } } });
    }

    for (const [categoryId, cents] of desired) {
      const existing = before.allocations.find((a) => a.categoryId === categoryId);
      if (!existing) {
        await tx.budget2CategoryAllocation.create({
          data: { budgetId: before.id, categoryId, amount: fromCents(cents), allocationType: "FIXED" },
        });
        continue;
      }
      if (toCents(Number(existing.amount)) === cents) continue;
      await tx.budget2CategoryAllocation.update({ where: { id: existing.id }, data: { amount: fromCents(cents) } });
      await tx.budgetVersion.create({
        data: {
          allocationId: existing.id,
          previousAmount: existing.amount,
          newAmount: fromCents(cents),
          reason: "Edición del presupuesto",
          changedById: input.actorUserId,
        },
      });
    }

    const after = await findOwned(tx, input.organizationId, input.id);
    await recordAudit(tx, {
      organizationId: input.organizationId,
      actorUserId: input.actorUserId,
      action: "BUDGET_UPDATED",
      entityType: "Budget",
      entityId: before.id,
      before: snapshot(before),
      after: snapshot(after),
    });
    return after;
  },

  async delete(tx: TransactionClient, input: DeleteBudgetInput) {
    const before = await findOwned(tx, input.organizationId, input.id);
    const allocationIds = before.allocations.map((a) => a.id);
    const reallocations = await tx.budgetReallocation.count({
      where: { OR: [{ fromId: { in: allocationIds } }, { toId: { in: allocationIds } }] },
    });
    if (reallocations > 0) {
      throw new BusinessRuleError(
        "Este presupuesto tiene redistribuciones registradas en el historial de auditoría y no se puede eliminar.",
      );
    }
    await tx.budget.delete({ where: { id: before.id } });
    await recordAudit(tx, {
      organizationId: input.organizationId,
      actorUserId: input.actorUserId,
      action: "BUDGET_DELETED",
      entityType: "Budget",
      entityId: before.id,
      before: snapshot(before),
    });
    return before;
  },

  async listByOrganization(tx: TransactionClient, organizationId: string) {
    return tx.budget.findMany({
      where: { organizationId },
      orderBy: { startDate: "desc" },
      include: withAllocations,
    });
  },
};
