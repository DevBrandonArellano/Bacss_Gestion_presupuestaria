import type { TransactionClient } from "@/lib/data/with-org-context";

export interface CreateIncomeInput {
  organizationId: string;
  createdById: string;
  accountId: string;
  categoryId: string;
  amount: number;
  date: Date;
  description: string;
  notes?: string | null;
}

export const incomeRepository = {
  async listByOrganization(tx: TransactionClient, organizationId: string, limit = 50) {
    return tx.income.findMany({
      where: { organizationId },
      orderBy: { date: "desc" },
      take: limit,
      include: { category: true, account: true },
    });
  },

  async create(tx: TransactionClient, input: CreateIncomeInput) {
    return tx.income.create({
      data: {
        organizationId: input.organizationId,
        createdById: input.createdById,
        accountId: input.accountId,
        categoryId: input.categoryId,
        amount: input.amount,
        date: input.date,
        description: input.description,
        notes: input.notes ?? null,
      },
    });
  },
};
