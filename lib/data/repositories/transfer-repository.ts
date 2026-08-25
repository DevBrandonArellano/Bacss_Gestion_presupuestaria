import type { TransactionClient } from "@/lib/data/with-org-context";

export interface CreateTransferInput {
  organizationId: string;
  fromAccountId: string;
  toAccountId: string;
  amount: number;
  date: Date;
  notes?: string | null;
}

export const transferRepository = {
  async listByOrganization(tx: TransactionClient, organizationId: string, limit = 20) {
    return tx.transfer.findMany({
      where: { organizationId },
      orderBy: { date: "desc" },
      take: limit,
      include: { fromAccount: true, toAccount: true },
    });
  },

  async create(tx: TransactionClient, input: CreateTransferInput) {
    if (input.fromAccountId === input.toAccountId) {
      throw new Error("La cuenta de origen y destino no pueden ser la misma.");
    }

    return tx.transfer.create({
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
