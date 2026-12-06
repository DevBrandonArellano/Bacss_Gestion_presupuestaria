import type { Transfer } from "@prisma/client";
import { recordAudit } from "@/lib/data/audit";
import { BusinessRuleError, RecordNotFoundError } from "@/lib/data/errors";
import { assertAccountOwned, assertAccountsNotArchived } from "@/lib/data/ownership";
import type { TransactionClient } from "@/lib/data/with-org-context";

interface TransferFields {
  fromAccountId: string;
  toAccountId: string;
  amount: number;
  date: Date;
  notes?: string | null;
}

export interface CreateTransferInput extends TransferFields {
  organizationId: string;
  actorUserId: string;
}

export interface UpdateTransferInput extends TransferFields {
  organizationId: string;
  actorUserId: string;
  id: string;
}

export interface DeleteTransferInput {
  organizationId: string;
  actorUserId: string;
  id: string;
}

function snapshot(transfer: Transfer) {
  return {
    fromAccountId: transfer.fromAccountId,
    toAccountId: transfer.toAccountId,
    amount: Number(transfer.amount),
    date: transfer.date.toISOString(),
    notes: transfer.notes,
  };
}

async function validateReferences(tx: TransactionClient, organizationId: string, fields: TransferFields) {
  if (fields.fromAccountId === fields.toAccountId) {
    throw new BusinessRuleError("La cuenta de origen y destino no pueden ser la misma.");
  }
  await assertAccountOwned(tx, organizationId, fields.fromAccountId);
  await assertAccountOwned(tx, organizationId, fields.toAccountId);
}

async function findOwned(tx: TransactionClient, organizationId: string, id: string) {
  const transfer = await tx.transfer.findFirst({ where: { id, organizationId } });
  if (!transfer) throw new RecordNotFoundError("la transferencia");
  return transfer;
}

export const transferRepository = {
  async listByOrganization(tx: TransactionClient, organizationId: string, limit = 20) {
    return tx.transfer.findMany({
      where: { organizationId },
      orderBy: [{ date: "desc" }, { createdAt: "desc" }],
      take: limit,
      include: { fromAccount: true, toAccount: true },
    });
  },

  async create(tx: TransactionClient, input: CreateTransferInput) {
    await validateReferences(tx, input.organizationId, input);
    const transfer = await tx.transfer.create({
      data: {
        organizationId: input.organizationId,
        fromAccountId: input.fromAccountId,
        toAccountId: input.toAccountId,
        amount: input.amount,
        date: input.date,
        notes: input.notes ?? null,
      },
    });
    await recordAudit(tx, {
      organizationId: input.organizationId,
      actorUserId: input.actorUserId,
      action: "TRANSFER_CREATED",
      entityType: "Transfer",
      entityId: transfer.id,
      after: snapshot(transfer),
    });
    return transfer;
  },

  async update(tx: TransactionClient, input: UpdateTransferInput) {
    const before = await findOwned(tx, input.organizationId, input.id);
    await assertAccountsNotArchived(tx, input.organizationId, [before.fromAccountId, before.toAccountId]);
    await validateReferences(tx, input.organizationId, input);
    const transfer = await tx.transfer.update({
      where: { id: before.id },
      data: {
        fromAccountId: input.fromAccountId,
        toAccountId: input.toAccountId,
        amount: input.amount,
        date: input.date,
        notes: input.notes ?? null,
      },
    });
    await recordAudit(tx, {
      organizationId: input.organizationId,
      actorUserId: input.actorUserId,
      action: "TRANSFER_UPDATED",
      entityType: "Transfer",
      entityId: transfer.id,
      before: snapshot(before),
      after: snapshot(transfer),
    });
    return transfer;
  },

  async delete(tx: TransactionClient, input: DeleteTransferInput) {
    const before = await findOwned(tx, input.organizationId, input.id);
    await assertAccountsNotArchived(tx, input.organizationId, [before.fromAccountId, before.toAccountId]);
    await tx.transfer.delete({ where: { id: before.id } });
    await recordAudit(tx, {
      organizationId: input.organizationId,
      actorUserId: input.actorUserId,
      action: "TRANSFER_DELETED",
      entityType: "Transfer",
      entityId: before.id,
      before: snapshot(before),
    });
    return before;
  },
};
