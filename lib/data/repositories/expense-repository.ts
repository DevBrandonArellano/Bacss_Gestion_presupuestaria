import type { Expense, ExpenseType } from "@prisma/client";
import { recordAudit } from "@/lib/data/audit";
import { RecordNotFoundError } from "@/lib/data/errors";
import { assertAccountOwned, assertAccountsNotArchived, assertCategoryOwned, assertSubcategoryOf } from "@/lib/data/ownership";
import type { TransactionClient } from "@/lib/data/with-org-context";

interface ExpenseFields {
  accountId: string;
  categoryId: string;
  subcategoryId?: string | null;
  amount: number;
  date: Date;
  description: string;
  expenseType: ExpenseType;
  notes?: string | null;
}

export interface CreateExpenseInput extends ExpenseFields {
  organizationId: string;
  createdById: string;
  /** Regla recurrente que generó el gasto, si aplica. */
  recurringRuleId?: string | null;
}

export interface UpdateExpenseInput extends ExpenseFields {
  organizationId: string;
  actorUserId: string;
  id: string;
}

export interface DeleteExpenseInput {
  organizationId: string;
  actorUserId: string;
  id: string;
}

/** Estado auditable de un gasto (montos como número, fechas ISO). */
function snapshot(expense: Expense) {
  return {
    accountId: expense.accountId,
    categoryId: expense.categoryId,
    subcategoryId: expense.subcategoryId,
    amount: Number(expense.amount),
    date: expense.date.toISOString(),
    description: expense.description,
    expenseType: expense.expenseType,
    notes: expense.notes,
  };
}

async function validateReferences(tx: TransactionClient, organizationId: string, fields: ExpenseFields) {
  await assertAccountOwned(tx, organizationId, fields.accountId);
  await assertCategoryOwned(tx, organizationId, fields.categoryId, "EXPENSE");
  if (fields.subcategoryId) await assertSubcategoryOf(tx, organizationId, fields.subcategoryId, fields.categoryId);
}

async function findOwned(tx: TransactionClient, organizationId: string, id: string) {
  const expense = await tx.expense.findFirst({ where: { id, organizationId } });
  if (!expense) throw new RecordNotFoundError("el gasto");
  return expense;
}

export const expenseRepository = {
  async listByOrganization(tx: TransactionClient, organizationId: string, limit = 50) {
    return tx.expense.findMany({
      where: { organizationId },
      orderBy: [{ date: "desc" }, { createdAt: "desc" }],
      take: limit,
      include: { category: true, subcategory: true, account: true },
    });
  },

  async create(tx: TransactionClient, input: CreateExpenseInput) {
    await validateReferences(tx, input.organizationId, input);

    const expense = await tx.expense.create({
      data: {
        organizationId: input.organizationId,
        createdById: input.createdById,
        accountId: input.accountId,
        categoryId: input.categoryId,
        subcategoryId: input.subcategoryId ?? null,
        amount: input.amount,
        date: input.date,
        description: input.description,
        expenseType: input.expenseType,
        notes: input.notes ?? null,
        recurringRuleId: input.recurringRuleId ?? null,
      },
    });

    await recordAudit(tx, {
      organizationId: input.organizationId,
      actorUserId: input.createdById,
      action: "EXPENSE_CREATED",
      entityType: "Expense",
      entityId: expense.id,
      after: snapshot(expense),
    });
    return expense;
  },

  async update(tx: TransactionClient, input: UpdateExpenseInput) {
    const before = await findOwned(tx, input.organizationId, input.id);
    await assertAccountsNotArchived(tx, input.organizationId, [before.accountId]);
    await validateReferences(tx, input.organizationId, input);

    const expense = await tx.expense.update({
      where: { id: before.id },
      data: {
        accountId: input.accountId,
        categoryId: input.categoryId,
        subcategoryId: input.subcategoryId ?? null,
        amount: input.amount,
        date: input.date,
        description: input.description,
        expenseType: input.expenseType,
        notes: input.notes ?? null,
      },
    });

    await recordAudit(tx, {
      organizationId: input.organizationId,
      actorUserId: input.actorUserId,
      action: "EXPENSE_UPDATED",
      entityType: "Expense",
      entityId: expense.id,
      before: snapshot(before),
      after: snapshot(expense),
    });
    return expense;
  },

  async delete(tx: TransactionClient, input: DeleteExpenseInput) {
    const before = await findOwned(tx, input.organizationId, input.id);
    await assertAccountsNotArchived(tx, input.organizationId, [before.accountId]);
    await tx.expense.delete({ where: { id: before.id } });
    await recordAudit(tx, {
      organizationId: input.organizationId,
      actorUserId: input.actorUserId,
      action: "EXPENSE_DELETED",
      entityType: "Expense",
      entityId: before.id,
      before: snapshot(before),
    });
    return before;
  },
};
