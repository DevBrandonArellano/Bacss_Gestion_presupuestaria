import { prisma } from "@/lib/data/prisma";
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
  async listByOrganization(organizationId: string, limit = 50) {
    return prisma.expense.findMany({
      where: { organizationId },
      orderBy: { date: "desc" },
      take: limit,
      include: { category: true, subcategory: true, account: true },
    });
  },

  /** Suma de gastos por categoría (incluye subcategorías) dentro de un rango de fechas — insumo del BudgetEngine. */
  async sumByCategory(organizationId: string, categoryId: string, from: Date, to: Date) {
    const result = await prisma.expense.aggregate({
      where: {
        organizationId,
        date: { gte: from, lte: to },
        OR: [{ categoryId }, { subcategoryId: categoryId }],
      },
      _sum: { amount: true },
    });
    return Number(result._sum.amount ?? 0);
  },

  async create(input: CreateExpenseInput) {
    if (input.subcategoryId) {
      const subcategory = await prisma.category.findFirst({
        where: { id: input.subcategoryId, organizationId: input.organizationId },
      });
      if (!subcategory || subcategory.parentCategoryId !== input.categoryId) {
        throw new Error("La subcategoría no pertenece a la categoría seleccionada.");
      }
    }

    return prisma.expense.create({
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
