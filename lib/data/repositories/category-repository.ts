import type { CategoryKind } from "@prisma/client";
import { recordAudit } from "@/lib/data/audit";
import { BusinessRuleError, RecordNotFoundError } from "@/lib/data/errors";
import type { TransactionClient } from "@/lib/data/with-org-context";

interface Actor {
  organizationId: string;
  actorUserId: string;
}

export interface CreateCategoryInput extends Actor {
  name: string;
  kind: CategoryKind;
  parentCategoryId?: string | null;
  icon?: string | null;
  color?: string | null;
}

/** Regla de negocio que la UI resuelve pidiendo confirmación explícita (`force`). */
export class CategoryHasUsageError extends BusinessRuleError {
  constructor() {
    super("La categoría tiene gastos u otros datos asociados.");
    this.name = "CategoryHasUsageError";
  }
}

export const categoryRepository = {
  async listByOrganization(tx: TransactionClient, organizationId: string) {
    return tx.category.findMany({
      where: { organizationId, isActive: true, parentCategoryId: null },
      orderBy: [{ order: "asc" }, { name: "asc" }],
      include: {
        subcategories: {
          where: { isActive: true },
          orderBy: [{ order: "asc" }, { name: "asc" }],
        },
      },
    });
  },

  async create(tx: TransactionClient, input: CreateCategoryInput) {
    const parentCategoryId = input.parentCategoryId ?? null;
    if (parentCategoryId) {
      const parent = await tx.category.findFirst({ where: { id: parentCategoryId, organizationId: input.organizationId } });
      if (!parent) throw new RecordNotFoundError("la categoría padre");
      if (parent.parentCategoryId) {
        throw new BusinessRuleError("No se pueden crear subcategorías de una subcategoría (máximo 2 niveles).");
      }
    }

    const maxOrder = await tx.category.aggregate({
      where: { organizationId: input.organizationId, parentCategoryId },
      _max: { order: true },
    });

    const category = await tx.category.create({
      data: {
        organizationId: input.organizationId,
        name: input.name,
        kind: input.kind,
        parentCategoryId,
        icon: input.icon ?? null,
        color: input.color ?? null,
        order: (maxOrder._max.order ?? -1) + 1,
      },
    });
    await recordAudit(tx, {
      organizationId: input.organizationId,
      actorUserId: input.actorUserId,
      action: "CATEGORY_CREATED",
      entityType: "Category",
      entityId: category.id,
      after: { name: category.name, kind: category.kind, parentCategoryId },
    });
    return category;
  },

  /**
   * Desactivación lógica (sección 7). Si la categoría tiene gastos asociados y
   * `force` no está activo, lanza `CategoryHasUsageError` para que la UI pida
   * confirmación explícita.
   */
  async deactivate(tx: TransactionClient, input: Actor & { categoryId: string; force?: boolean }) {
    const category = await tx.category.findFirst({ where: { id: input.categoryId, organizationId: input.organizationId } });
    if (!category) throw new RecordNotFoundError("la categoría");
    if (!input.force) {
      const usageCount = await tx.expense.count({
        where: { organizationId: input.organizationId, OR: [{ categoryId: category.id }, { subcategoryId: category.id }] },
      });
      if (usageCount > 0) throw new CategoryHasUsageError();
    }

    await tx.category.update({ where: { id: category.id }, data: { isActive: false } });
    await recordAudit(tx, {
      organizationId: input.organizationId,
      actorUserId: input.actorUserId,
      action: "CATEGORY_DEACTIVATED",
      entityType: "Category",
      entityId: category.id,
      before: { name: category.name, isActive: true },
      after: { isActive: false },
    });
  },
};
