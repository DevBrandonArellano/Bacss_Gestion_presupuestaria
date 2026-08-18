import { prisma } from "@/lib/data/prisma";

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
  async listByOrganization(organizationId: string, limit = 50) {
    return prisma.income.findMany({
      where: { organizationId },
      orderBy: { date: "desc" },
      take: limit,
      include: { category: true, account: true },
    });
  },

  async create(input: CreateIncomeInput) {
    return prisma.income.create({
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
