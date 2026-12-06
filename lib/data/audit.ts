import type { Prisma } from "@prisma/client";
import type { TransactionClient } from "@/lib/data/with-org-context";

/**
 * Catálogo cerrado de acciones auditables. Agregar una acción aquí obliga a
 * decidir explícitamente su nombre (la página /auditoria las traduce).
 */
export const AUDIT_ACTIONS = [
  "BUDGET_REALLOCATION_APPLIED",
  "EXPENSE_CREATED",
  "EXPENSE_UPDATED",
  "EXPENSE_DELETED",
  "INCOME_CREATED",
  "INCOME_UPDATED",
  "INCOME_DELETED",
  "TRANSFER_CREATED",
  "TRANSFER_UPDATED",
  "TRANSFER_DELETED",
  "BUDGET_CREATED",
  "BUDGET_UPDATED",
  "BUDGET_DELETED",
  "ACCOUNT_CREATED",
  "ACCOUNT_UPDATED",
  "ACCOUNT_ARCHIVED",
  "ACCOUNT_RESTORED",
  "GOAL_CREATED",
  "GOAL_UPDATED",
  "GOAL_DELETED",
  "GOAL_CONTRIBUTION_ADDED",
  "GOAL_CONTRIBUTION_DELETED",
  "RECURRING_RULE_CREATED",
  "RECURRING_RULE_PAUSED",
  "RECURRING_RULE_RESUMED",
  "RECURRING_RULE_DELETED",
  "RECURRING_OCCURRENCE_SKIPPED",
  "CATEGORY_RULE_CREATED",
  "CATEGORY_RULE_DELETED",
  "IMPORT_COMPLETED",
  "SCENARIO_CREATED",
  "SCENARIO_DELETED",
  "ORGANIZATION_CREATED",
  "INVITATION_CREATED",
  "INVITATION_REVOKED",
  "INVITATION_ACCEPTED",
  "MEMBER_ROLE_CHANGED",
  "MEMBER_REMOVED",
  "CATEGORY_CREATED",
  "CATEGORY_DEACTIVATED",
] as const;

export type AuditAction = (typeof AUDIT_ACTIONS)[number];

export interface AuditEntry {
  organizationId: string;
  actorUserId: string;
  action: AuditAction;
  entityType: string;
  entityId: string;
  before?: Prisma.InputJsonValue | null;
  after?: Prisma.InputJsonValue | null;
}

/**
 * Registra una entrada de auditoría dentro de la MISMA transacción que la
 * mutación: si la mutación se revierte, la auditoría también (y viceversa).
 */
export async function recordAudit(tx: TransactionClient, entry: AuditEntry) {
  return tx.auditLog.create({
    data: {
      organizationId: entry.organizationId,
      actorUserId: entry.actorUserId,
      action: entry.action,
      entityType: entry.entityType,
      entityId: entry.entityId,
      before: entry.before ?? undefined,
      after: entry.after ?? undefined,
    },
  });
}
