import type { TransactionClient } from "@/lib/data/with-org-context";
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
  async listByOrganization(tx: TransactionClient, organizationId: string) {
    return tx.account.findMany({
      where: { organizationId, isArchived: false },
      orderBy: { name: "asc" },
    });
  },

  async create(tx: TransactionClient, input: CreateAccountInput) {
    return tx.account.create({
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
