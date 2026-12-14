import type { CategoryKind } from "@prisma/client";
import { BusinessRuleError, OwnershipError } from "@/lib/data/errors";
import type { TransactionClient } from "@/lib/data/with-org-context";

/**
 * Verificación de propiedad de ids recibidos del cliente. RLS impide LEER filas
 * ajenas, pero una FK a una fila de otra organización no la detiene en un
 * INSERT/UPDATE: por eso cada id referenciado se comprueba aquí.
 */

export async function assertAccountOwned(
  tx: TransactionClient,
  organizationId: string,
  accountId: string,
  { allowArchived = false }: { allowArchived?: boolean } = {},
) {
  const account = await tx.account.findFirst({ where: { id: accountId, organizationId } });
  if (!account) throw new OwnershipError("accountNotFound");
  if (account.isArchived && !allowArchived) throw new OwnershipError("accountArchived");
  return account;
}

/**
 * Un movimiento ya registrado en una cuenta archivada no se puede editar ni
 * eliminar: la cuenta se archivó con saldo 0 y debe seguir así. Se llama con
 * las cuentas del estado ANTERIOR del movimiento.
 */
export async function assertAccountsNotArchived(tx: TransactionClient, organizationId: string, accountIds: string[]) {
  const archived = await tx.account.findFirst({
    where: { id: { in: accountIds }, organizationId, isArchived: true },
    select: { name: true },
  });
  if (archived) {
    throw new BusinessRuleError("accountArchivedNamed", { name: archived.name });
  }
}

export async function assertCategoryOwned(
  tx: TransactionClient,
  organizationId: string,
  categoryId: string,
  kind: CategoryKind,
) {
  const category = await tx.category.findFirst({ where: { id: categoryId, organizationId } });
  if (!category || category.kind !== kind) {
    throw new OwnershipError(kind === "EXPENSE" ? "expenseCategoryNotFound" : "incomeCategoryNotFound");
  }
  return category;
}

export async function assertSubcategoryOf(
  tx: TransactionClient,
  organizationId: string,
  subcategoryId: string,
  parentCategoryId: string,
) {
  const subcategory = await tx.category.findFirst({ where: { id: subcategoryId, organizationId } });
  if (!subcategory || subcategory.parentCategoryId !== parentCategoryId) {
    throw new OwnershipError("subcategoryMismatch");
  }
  return subcategory;
}
