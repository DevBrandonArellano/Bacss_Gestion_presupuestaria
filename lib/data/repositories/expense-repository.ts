import type { TransactionClient } from "@/lib/data/with-org-context";
import type { ExpenseType } from "@prisma/client";

export interface CreateExpenseInput {
  organizationId: string;
  createdById: string;
  accountId: string;
  categoryId: string;
  subcategoryId?: string | null;
  amount: number;
  date: Date;
  description: string;
  expenseType: ExpenseType;
  notes?: string | null;
}

export const expenseRepository = {
  async listByOrganization(tx: TransactionClient, organizationId: string, limit = 50) {
    return tx.expense.findMany({
      where: { organizationId },
      orderBy: { date: "desc" },
      take: limit,
      include: { category: true, subcategory: true, account: true },
    });
  },

  async create(tx: TransactionClient, input: CreateExpenseInput) {
    if (input.subcategoryId) {
      const subcategory = await tx.category.findFirst({
        where: { id: input.subcategoryId, organizationId: input.organizationId },
      });
      if (!subcategory || subcategory.parentCategoryId !== input.categoryId) {
        throw new Error("La subcategoría no pertenece a la categoría seleccionada.");
      }
    }

    return tx.expense.create({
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
      },
    });
  },
};
