import { prisma } from "@/lib/data/prisma";

export interface CreateTransferInput {
  organizationId: string;
  fromAccountId: string;
  toAccountId: string;
  amount: number;
  date: Date;
  notes?: string | null;
}

export const transferRepository = {
  async listByOrganization(organizationId: string, limit = 20) {
    return prisma.transfer.findMany({
      where: { organizationId },
      orderBy: { date: "desc" },
      take: limit,
      include: { fromAccount: true, toAccount: true },
    });
  },

  async create(input: CreateTransferInput) {
    if (input.fromAccountId === input.toAccountId) {
      throw new Error("La cuenta de origen y destino no pueden ser la misma.");
    }

    return prisma.transfer.create({
      data: {
        organizationId: input.organizationId,
        fromAccountId: input.fromAccountId,
        toAccountId: input.toAccountId,
        amount: input.amount,
        date: input.date,
        notes: input.notes ?? null,
      },
    });
  },
};
