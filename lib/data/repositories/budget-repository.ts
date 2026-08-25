import { validateAllocations } from "@/lib/core/budget-engine";
import { fromCents, toCents, type Cents } from "@/lib/core/money";
import type { TransactionClient } from "@/lib/data/with-org-context";
import type { AllocationType, BudgetPeriodType } from "@prisma/client";

export interface CreateBudgetAllocationInput {
  categoryId: string;
  /** Monto en dólares (no centavos) — se canonicaliza internamente. */
  amount: number;
  allocationType: AllocationType;
}

export interface CreateBudgetInput {
  organizationId: string;
  name: string;
  periodType: BudgetPeriodType;
  startDate: Date;
  endDate: Date;
  totalAmount: number;
  allowFlexible: boolean;
  allocations: CreateBudgetAllocationInput[];
}

export class BudgetAllocationExceedsTotalError extends Error {
  constructor(public readonly excessCents: Cents) {
    super(
      `El presupuesto asignado supera el presupuesto global en $${fromCents(excessCents).toFixed(2)}.`,
    );
    this.name = "BudgetAllocationExceedsTotalError";
  }
}

export const budgetRepository = {
  async create(tx: TransactionClient, input: CreateBudgetInput) {
    if (input.endDate <= input.startDate) {
      throw new Error("La fecha final debe ser posterior a la inicial.");
    }

    const totalBudgetCents = toCents(input.totalAmount);
    const allocationCentsByCategory = input.allocations.map((a) => toCents(a.amount));

    const validation = validateAllocations({
      totalBudget: totalBudgetCents,
      allocations: allocationCentsByCategory,
      allowFlexible: input.allowFlexible,
    });

    if (!validation.isValid) {
      throw new BudgetAllocationExceedsTotalError(validation.excess);
    }

    return tx.budget.create({
      data: {
        organizationId: input.organizationId,
        name: input.name,
        periodType: input.periodType,
        startDate: input.startDate,
        endDate: input.endDate,
        totalAmount: fromCents(totalBudgetCents),
        allowFlexible: input.allowFlexible,
        allocations: {
          create: input.allocations.map((allocation, index) => ({
            categoryId: allocation.categoryId,
            amount: fromCents(allocationCentsByCategory[index]),
            allocationType: allocation.allocationType,
          })),
        },
      },
      include: { allocations: { include: { category: true } } },
    });
  },

  async listByOrganization(tx: TransactionClient, organizationId: string) {
    return tx.budget.findMany({
      where: { organizationId },
      orderBy: { startDate: "desc" },
      include: { allocations: { include: { category: true } } },
    });
  },
};
