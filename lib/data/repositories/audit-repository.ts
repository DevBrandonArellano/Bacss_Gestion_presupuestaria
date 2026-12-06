import { diffAuditValues, type AuditFieldChange } from "@/lib/core/audit/diff";
import type { TransactionClient } from "@/lib/data/with-org-context";

export const AUDIT_PAGE_SIZE = 50;

/** Campos de `before`/`after` que guardan un id; en la vista se reemplazan por el nombre. */
const ACCOUNT_FIELDS = new Set(["accountId", "fromAccountId", "toAccountId"]);
const CATEGORY_FIELDS = new Set([
  "categoryId",
  "subcategoryId",
  "parentCategoryId",
  "defaultExpenseCategoryId",
  "defaultIncomeCategoryId",
]);

/**
 * Nombres de las cuentas y categorías citadas en las entradas, buscados en una
 * sola consulta por tipo y siempre dentro de la organización. Un id que ya no
 * existe (o no es de la organización) se muestra tal cual.
 */
async function referenceNames(
  tx: TransactionClient,
  organizationId: string,
  entries: AuditEntryView[],
) {
  const ids = { account: new Set<string>(), category: new Set<string>() };
  for (const change of entries.flatMap((e) => e.changes)) {
    const bucket = ACCOUNT_FIELDS.has(change.field)
      ? ids.account
      : CATEGORY_FIELDS.has(change.field)
        ? ids.category
        : null;
    for (const value of [change.before, change.after])
      if (bucket && value) bucket.add(value);
  }
  const names = new Map<string, string>();
  if (ids.account.size > 0) {
    const accounts = await tx.account.findMany({
      where: { organizationId, id: { in: [...ids.account] } },
      select: { id: true, name: true },
    });
    for (const a of accounts) names.set(a.id, a.name);
  }
  if (ids.category.size > 0) {
    const categories = await tx.category.findMany({
      where: { organizationId, id: { in: [...ids.category] } },
      select: { id: true, name: true },
    });
    for (const c of categories) names.set(c.id, c.name);
  }
  return names;
}

export interface AuditFilters {
  entityType?: string | null;
  actorUserId?: string | null;
  /** Desde esta fecha (inclusive). */
  from?: Date | null;
  /** Hasta el final de este día. */
  to?: Date | null;
  page?: number;
  pageSize?: number;
}

export interface AuditEntryView {
  id: string;
  action: string;
  entityType: string;
  entityId: string;
  actorEmail: string;
  createdAt: Date;
  changes: AuditFieldChange[];
}

export const auditRepository = {
  async list(
    tx: TransactionClient,
    organizationId: string,
    filters: AuditFilters,
  ): Promise<{ entries: AuditEntryView[]; hasMore: boolean }> {
    const pageSize = filters.pageSize ?? AUDIT_PAGE_SIZE;
    const page = Math.max(1, filters.page ?? 1);
    const createdAt = {
      ...(filters.from ? { gte: filters.from } : {}),
      ...(filters.to
        ? { lt: new Date(filters.to.getTime() + 86_400_000) }
        : {}),
    };
    // Una fila de más para saber si hay otra página sin contar todo.
    const rows = await tx.auditLog.findMany({
      where: {
        organizationId,
        ...(filters.entityType ? { entityType: filters.entityType } : {}),
        ...(filters.actorUserId ? { actorUserId: filters.actorUserId } : {}),
        ...(filters.from || filters.to ? { createdAt } : {}),
      },
      include: { actor: { select: { email: true } } },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      skip: (page - 1) * pageSize,
      take: pageSize + 1,
    });
    const entries: AuditEntryView[] = rows.slice(0, pageSize).map((row) => ({
      id: row.id,
      action: row.action,
      entityType: row.entityType,
      entityId: row.entityId,
      actorEmail: row.actor.email,
      createdAt: row.createdAt,
      changes: diffAuditValues(row.before, row.after),
    }));
    const names = await referenceNames(tx, organizationId, entries);
    const named = (field: string, value: string | null) =>
      value && (ACCOUNT_FIELDS.has(field) || CATEGORY_FIELDS.has(field))
        ? (names.get(value) ?? value)
        : value;
    for (const entry of entries) {
      entry.changes = entry.changes.map((c) => ({
        ...c,
        before: named(c.field, c.before),
        after: named(c.field, c.after),
      }));
    }
    return { hasMore: rows.length > pageSize, entries };
  },

  /** Valores posibles de los filtros: solo lo que existe en la auditoría de la organización. */
  async filterOptions(tx: TransactionClient, organizationId: string) {
    const types = await tx.auditLog.findMany({
      where: { organizationId },
      distinct: ["entityType"],
      select: { entityType: true },
    });
    const actors = await tx.auditLog.findMany({
      where: { organizationId },
      distinct: ["actorUserId"],
      select: { actorUserId: true, actor: { select: { email: true } } },
    });
    return {
      entityTypes: types.map((t) => t.entityType).sort(),
      actors: actors
        .map((a) => ({ userId: a.actorUserId, email: a.actor.email }))
        .sort((x, y) => x.email.localeCompare(y.email)),
    };
  },
};
