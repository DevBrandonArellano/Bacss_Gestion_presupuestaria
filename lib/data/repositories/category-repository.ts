import type { TransactionClient } from "@/lib/data/with-org-context";
import type { CategoryKind } from "@prisma/client";

export interface CreateCategoryInput {
  organizationId: string;
  name: string;
  kind: CategoryKind;
  parentCategoryId?: string | null;
  icon?: string | null;
  color?: string | null;
}

export class CategoryHasUsageError extends Error {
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
    if (input.parentCategoryId) {
      const parent = await tx.category.findFirst({
        where: { id: input.parentCategoryId, organizationId: input.organizationId },
      });
      if (!parent) throw new Error("Categoría padre no encontrada.");
      if (parent.parentCategoryId) {
        throw new Error("No se pueden crear subcategorías de una subcategoría (máximo 2 niveles).");
      }
    }

    const maxOrder = await tx.category.aggregate({
      where: {
        organizationId: input.organizationId,
        parentCategoryId: input.parentCategoryId ?? null,
      },
      _max: { order: true },
    });

    return tx.category.create({
      data: {
        organizationId: input.organizationId,
        name: input.name,
        kind: input.kind,
        parentCategoryId: input.parentCategoryId ?? null,
        icon: input.icon ?? null,
        color: input.color ?? null,
        order: (maxOrder._max.order ?? -1) + 1,
      },
    });
  },

  async rename(tx: TransactionClient, organizationId: string, categoryId: string, name: string) {
    await tx.category.updateMany({
      where: { id: categoryId, organizationId },
      data: { name },
    });
  },

  /**
   * Desactivación lógica (sección 7). Si la categoría tiene gastos o
   * asignaciones asociadas y `force` no está activo, lanza
   * `CategoryHasUsageError` para que la UI pida confirmación explícita.
   */
  async deactivate(tx: TransactionClient, organizationId: string, categoryId: string, force = false) {
    if (!force) {
      const usageCount = await tx.expense.count({
        where: { organizationId, OR: [{ categoryId }, { subcategoryId: categoryId }] },
      });
      if (usageCount > 0) throw new CategoryHasUsageError();
    }

    await tx.category.updateMany({
      where: { id: categoryId, organizationId },
      data: { isActive: false },
    });
  },
};
