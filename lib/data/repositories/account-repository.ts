import { prisma } from "@/lib/data/prisma";
import type { AccountType } from "@prisma/client";

export interface CreateAccountInput {
  organizationId: string;
  name: string;
  type: AccountType;
  creditLimit?: number | null;
  statementDay?: number | null;
  dueDay?: number | null;
}

export const accountRepository = {
  async listByOrganization(organizationId: string) {
    return prisma.account.findMany({
      where: { organizationId, isArchived: false },
      orderBy: { name: "asc" },
    });
  },

  async create(input: CreateAccountInput) {
    return prisma.account.create({
      data: {
        organizationId: input.organizationId,
        name: input.name,
        type: input.type,
        creditLimit: input.creditLimit ?? null,
        statementDay: input.statementDay ?? null,
        dueDay: input.dueDay ?? null,
      },
    });
  },
};
