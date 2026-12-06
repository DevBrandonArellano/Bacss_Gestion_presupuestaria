import type { Income } from "@prisma/client";
import { recordAudit } from "@/lib/data/audit";
import { RecordNotFoundError } from "@/lib/data/errors";
import { assertAccountOwned, assertAccountsNotArchived, assertCategoryOwned } from "@/lib/data/ownership";
import type { TransactionClient } from "@/lib/data/with-org-context";

interface IncomeFields {
  accountId: string;
  categoryId: string;
  amount: number;
  date: Date;
  description: string;
  notes?: string | null;
}

export interface CreateIncomeInput extends IncomeFields {
  organizationId: string;
  createdById: string;
  /** Regla recurrente que generó el ingreso, si aplica. */
  recurringRuleId?: string | null;
}

export interface UpdateIncomeInput extends IncomeFields {
  organizationId: string;
  actorUserId: string;
  id: string;
}

export interface DeleteIncomeInput {
  organizationId: string;
  actorUserId: string;
  id: string;
}

function snapshot(income: Income) {
  return {
    accountId: income.accountId,
    categoryId: income.categoryId,
    amount: Number(income.amount),
    date: income.date.toISOString(),
    description: income.description,
    notes: income.notes,
  };
}

async function validateReferences(tx: TransactionClient, organizationId: string, fields: IncomeFields) {
  await assertAccountOwned(tx, organizationId, fields.accountId);
  await assertCategoryOwned(tx, organizationId, fields.categoryId, "INCOME");
}

async function findOwned(tx: TransactionClient, organizationId: string, id: string) {
  const income = await tx.income.findFirst({ where: { id, organizationId } });
  if (!income) throw new RecordNotFoundError("el ingreso");
  return income;
}

export const incomeRepository = {
  async listByOrganization(tx: TransactionClient, organizationId: string, limit = 50) {
    return tx.income.findMany({
      where: { organizationId },
      orderBy: [{ date: "desc" }, { createdAt: "desc" }],
      take: limit,
      include: { category: true, account: true },
    });
  },

  async create(tx: TransactionClient, input: CreateIncomeInput) {
    await validateReferences(tx, input.organizationId, input);
    const income = await tx.income.create({
      data: {
        organizationId: input.organizationId,
        createdById: input.createdById,
        accountId: input.accountId,
        categoryId: input.categoryId,
        amount: input.amount,
        date: input.date,
        description: input.description,
        notes: input.notes ?? null,
        recurringRuleId: input.recurringRuleId ?? null,
      },
    });
    await recordAudit(tx, {
      organizationId: input.organizationId,
      actorUserId: input.createdById,
      action: "INCOME_CREATED",
      entityType: "Income",
      entityId: income.id,
      after: snapshot(income),
    });
    return income;
  },

  async update(tx: TransactionClient, input: UpdateIncomeInput) {
    const before = await findOwned(tx, input.organizationId, input.id);
    await assertAccountsNotArchived(tx, input.organizationId, [before.accountId]);
    await validateReferences(tx, input.organizationId, input);
    const income = await tx.income.update({
      where: { id: before.id },
      data: {
        accountId: input.accountId,
        categoryId: input.categoryId,
        amount: input.amount,
        date: input.date,
        description: input.description,
        notes: input.notes ?? null,
      },
    });
    await recordAudit(tx, {
      organizationId: input.organizationId,
      actorUserId: input.actorUserId,
      action: "INCOME_UPDATED",
      entityType: "Income",
      entityId: income.id,
      before: snapshot(before),
      after: snapshot(income),
    });
    return income;
  },

  async delete(tx: TransactionClient, input: DeleteIncomeInput) {
    const before = await findOwned(tx, input.organizationId, input.id);
    await assertAccountsNotArchived(tx, input.organizationId, [before.accountId]);
    await tx.income.delete({ where: { id: before.id } });
    await recordAudit(tx, {
      organizationId: input.organizationId,
      actorUserId: input.actorUserId,
      action: "INCOME_DELETED",
      entityType: "Income",
      entityId: before.id,
      before: snapshot(before),
    });
    return before;
  },
};
