import { fromCents, toCents, type Cents } from "@/lib/core/money";
import { recordAudit } from "@/lib/data/audit";
import type { TransactionClient } from "@/lib/data/with-org-context";

export interface ApplyReallocationInput {
  organizationId: string;
  requestedById: string;
  fromAllocationId: string;
  toAllocationId: string;
  /** Monto en dólares (no centavos) — se canonicaliza internamente. */
  amount: number;
  reason: string;
}

export class ReallocationNotFoundError extends Error {
  constructor() {
    super("Una de las asignaciones no existe o no pertenece a tu organización.");
    this.name = "ReallocationNotFoundError";
  }
}

export class ReallocationCrossBudgetError extends Error {
  constructor() {
    super("Solo se puede redistribuir entre categorías del mismo presupuesto.");
    this.name = "ReallocationCrossBudgetError";
  }
}

export class ReallocationExceedsAvailableError extends Error {
  constructor(public readonly availableCents: Cents) {
    super(
      `La categoría donante solo tiene $${fromCents(availableCents).toFixed(2)} disponibles (asignado − gastado) — no se puede redistribuir más que eso.`,
    );
    this.name = "ReallocationExceedsAvailableError";
  }
}

/**
 * Mueve un monto entre dos asignaciones del mismo presupuesto (nunca entre
 * organizaciones ni presupuestos distintos), registra un `BudgetReallocation`
 * y un `AuditLog` — siempre a partir de una confirmación explícita del
 * usuario en la UI, nunca automático (sección 25-26, 71-73, 110).
 */
export const reallocationRepository = {
  async apply(tx: TransactionClient, input: ApplyReallocationInput) {
    // Secuencial: dentro de una transacción todo va por una sola conexión.
    const from = await tx.budget2CategoryAllocation.findFirst({
      where: { id: input.fromAllocationId, budget: { organizationId: input.organizationId } },
      include: { budget: { select: { startDate: true, endDate: true } } },
    });
    const to = await tx.budget2CategoryAllocation.findFirst({
      where: { id: input.toAllocationId, budget: { organizationId: input.organizationId } },
    });

    if (!from || !to) throw new ReallocationNotFoundError();
    if (from.budgetId !== to.budgetId) throw new ReallocationCrossBudgetError();

    const amountCents = toCents(input.amount);
    const fromAmountCents = toCents(Number(from.amount));

    // Disponible real de la donante = asignado − gastado en el período del
    // presupuesto (no solo lo asignado): si alguien gastó entre que se
    // generó la sugerencia y se confirma, no se puede redistribuir más de lo
    // que en realidad queda.
    const spentResult = await tx.expense.aggregate({
      where: {
        organizationId: input.organizationId,
        categoryId: from.categoryId,
        date: { gte: from.budget.startDate, lte: from.budget.endDate },
      },
      _sum: { amount: true },
    });
    const spentCents = toCents(Number(spentResult._sum.amount ?? 0));
    const availableCents = fromAmountCents - spentCents;

    if (amountCents <= 0 || amountCents > availableCents) {
      throw new ReallocationExceedsAvailableError(availableCents);
    }

    const toAmountCents = toCents(Number(to.amount));

    const updatedFrom = await tx.budget2CategoryAllocation.update({
      where: { id: from.id },
      data: { amount: fromCents(fromAmountCents - amountCents) },
    });
    const updatedTo = await tx.budget2CategoryAllocation.update({
      where: { id: to.id },
      data: { amount: fromCents(toAmountCents + amountCents) },
    });

    const reallocation = await tx.budgetReallocation.create({
      data: {
        organizationId: input.organizationId,
        fromId: from.id,
        toId: to.id,
        amount: fromCents(amountCents),
        reason: input.reason,
        requestedById: input.requestedById,
      },
    });

    await recordAudit(tx, {
      organizationId: input.organizationId,
      actorUserId: input.requestedById,
      action: "BUDGET_REALLOCATION_APPLIED",
      entityType: "BudgetReallocation",
      entityId: reallocation.id,
      before: { fromAmount: fromCents(fromAmountCents), toAmount: fromCents(toAmountCents) },
      after: { fromAmount: fromCents(fromAmountCents - amountCents), toAmount: fromCents(toAmountCents + amountCents) },
    });

    return { reallocation, from: updatedFrom, to: updatedTo };
  },
};
