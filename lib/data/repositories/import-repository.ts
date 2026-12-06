import type { Category } from "@prisma/client";
import { parseCsv } from "@/lib/core/import/csv";
import { MAX_IMPORT_BYTES, MAX_IMPORT_ROWS } from "@/lib/core/import/limits";
import {
  buildImportPreview,
  movementFingerprint,
  type ColumnMapping,
  type ImportPreview,
  type MovementKind,
  type SignMode,
} from "@/lib/core/import/preview";
import { fromCents, toCents } from "@/lib/core/money";
import { recordAudit } from "@/lib/data/audit";
import { BusinessRuleError, OwnershipError, RecordNotFoundError } from "@/lib/data/errors";
import { assertAccountOwned } from "@/lib/data/ownership";
import { expenseRepository } from "@/lib/data/repositories/expense-repository";
import { incomeRepository } from "@/lib/data/repositories/income-repository";
import type { TransactionClient } from "@/lib/data/with-org-context";

interface Actor {
  organizationId: string;
  actorUserId: string;
}

export interface PreviewInput {
  text: string;
  mapping: ColumnMapping;
  signMode: SignMode;
}

export interface CommitInput extends Actor, PreviewInput {
  accountId: string;
  defaultExpenseCategoryId: string | null;
  defaultIncomeCategoryId: string | null;
  /** Categoría elegida a mano para una línea del archivo (gana a la regla y al valor por defecto). */
  categoryOverrides: Record<number, string>;
}

export interface CategoryRuleView {
  id: string;
  pattern: string;
  categoryId: string;
  categoryName: string;
  kind: MovementKind;
}

function parseWithinLimits(text: string): string[][] {
  if (new TextEncoder().encode(text).length > MAX_IMPORT_BYTES) {
    throw new BusinessRuleError(`El archivo supera el máximo de ${MAX_IMPORT_BYTES / 1000} KB.`);
  }
  const rows = parseCsv(text);
  if (rows.length === 0) throw new BusinessRuleError("El archivo está vacío.");
  if (rows.length > MAX_IMPORT_ROWS + 1) {
    throw new BusinessRuleError(`El archivo tiene más de ${MAX_IMPORT_ROWS} filas. Divídelo en partes.`);
  }
  return rows;
}

/** Huellas de los movimientos ya registrados en el rango de fechas del archivo. */
async function existingFingerprints(tx: TransactionClient, organizationId: string, rows: string[][], input: PreviewInput) {
  const draft = buildImportPreview({ rows, mapping: input.mapping, signMode: input.signMode, existingFingerprints: new Set(), rules: [] });
  const dates = draft.rows.flatMap((row) => (row.date ? [row.date.getTime()] : []));
  if (dates.length === 0) return new Set<string>();
  const range = { gte: new Date(Math.min(...dates)), lte: new Date(Math.max(...dates)) };
  const select = { date: true, amount: true, description: true } as const;
  const expenses = await tx.expense.findMany({ where: { organizationId, date: range }, select });
  const incomes = await tx.income.findMany({ where: { organizationId, date: range }, select });
  return new Set([
    ...expenses.map((e) => movementFingerprint("EXPENSE", e.date, toCents(e.amount.toString()), e.description)),
    ...incomes.map((i) => movementFingerprint("INCOME", i.date, toCents(i.amount.toString()), i.description)),
  ]);
}

async function ownedCategory(tx: TransactionClient, organizationId: string, id: string): Promise<Category> {
  const category = await tx.category.findFirst({ where: { id, organizationId } });
  if (!category) throw new OwnershipError("La categoría seleccionada no existe.");
  return category;
}

export const categoryRuleRepository = {
  async list(tx: TransactionClient, organizationId: string): Promise<CategoryRuleView[]> {
    const rules = await tx.categoryRule.findMany({
      where: { organizationId },
      include: { category: { select: { name: true, kind: true } } },
      orderBy: { createdAt: "asc" },
    });
    return rules.map((rule) => ({
      id: rule.id,
      pattern: rule.matchPattern,
      categoryId: rule.categoryId,
      categoryName: rule.category.name,
      kind: rule.category.kind,
    }));
  },

  async create(tx: TransactionClient, input: Actor & { pattern: string; categoryId: string }) {
    const pattern = input.pattern.trim();
    if (pattern === "") throw new BusinessRuleError("Escribe el texto a buscar en la descripción.");
    await ownedCategory(tx, input.organizationId, input.categoryId);
    const rule = await tx.categoryRule.create({
      data: { organizationId: input.organizationId, matchPattern: pattern, categoryId: input.categoryId },
    });
    await recordAudit(tx, {
      organizationId: input.organizationId,
      actorUserId: input.actorUserId,
      action: "CATEGORY_RULE_CREATED",
      entityType: "CategoryRule",
      entityId: rule.id,
      after: { matchPattern: rule.matchPattern, categoryId: rule.categoryId },
    });
    return rule;
  },

  async delete(tx: TransactionClient, input: Actor & { id: string }) {
    const rule = await tx.categoryRule.findFirst({ where: { id: input.id, organizationId: input.organizationId } });
    if (!rule) throw new RecordNotFoundError("la regla de categoría");
    await tx.categoryRule.delete({ where: { id: rule.id } });
    await recordAudit(tx, {
      organizationId: input.organizationId,
      actorUserId: input.actorUserId,
      action: "CATEGORY_RULE_DELETED",
      entityType: "CategoryRule",
      entityId: rule.id,
      before: { matchPattern: rule.matchPattern, categoryId: rule.categoryId },
    });
  },
};

export const importRepository = {
  async preview(tx: TransactionClient, organizationId: string, input: PreviewInput): Promise<ImportPreview> {
    const rows = parseWithinLimits(input.text);
    const rules = await categoryRuleRepository.list(tx, organizationId);
    return buildImportPreview({
      rows,
      mapping: input.mapping,
      signMode: input.signMode,
      existingFingerprints: await existingFingerprints(tx, organizationId, rows, input),
      rules: rules.map((rule) => ({ pattern: rule.pattern, categoryId: rule.categoryId, kind: rule.kind })),
    });
  },

  /**
   * Importa las filas válidas y no duplicadas. Rehace la vista previa en el
   * servidor (nada de lo que manda el navegador se usa sin validar) y corre en
   * una sola transacción: o entra todo, o nada.
   */
  async commit(tx: TransactionClient, input: CommitInput) {
    await assertAccountOwned(tx, input.organizationId, input.accountId);
    const preview = await importRepository.preview(tx, input.organizationId, input);
    const categories = new Map<string, Category>();
    const resolve = async (id: string) => {
      if (!categories.has(id)) categories.set(id, await ownedCategory(tx, input.organizationId, id));
      return categories.get(id)!;
    };
    for (const id of [input.defaultExpenseCategoryId, input.defaultIncomeCategoryId]) {
      if (id) await resolve(id);
    }

    let imported = 0;
    for (const row of preview.rows) {
      if (row.status !== "OK") continue;
      const kind = row.kind!;
      const categoryId =
        input.categoryOverrides[row.line] ??
        row.suggestedCategoryId ??
        (kind === "EXPENSE" ? input.defaultExpenseCategoryId : input.defaultIncomeCategoryId);
      if (!categoryId) {
        throw new BusinessRuleError(
          `La línea ${row.line} es un ${kind === "EXPENSE" ? "gasto" : "ingreso"} sin categoría: elige una categoría por defecto o una para esa fila.`,
        );
      }
      const category = await resolve(categoryId);
      if (category.kind !== kind) {
        throw new BusinessRuleError(`La categoría de la línea ${row.line} no corresponde a un ${kind === "EXPENSE" ? "gasto" : "ingreso"}.`);
      }
      const common = {
        organizationId: input.organizationId,
        createdById: input.actorUserId,
        accountId: input.accountId,
        amount: fromCents(row.amountCents!),
        date: row.date!,
        description: row.description, // ya recortada a MAX_DESCRIPTION_LENGTH en la vista previa
      };
      if (kind === "EXPENSE") {
        // Una subcategoría se guarda bajo su categoría padre, que es la que lleva el presupuesto.
        await expenseRepository.create(tx, {
          ...common,
          categoryId: category.parentCategoryId ?? category.id,
          subcategoryId: category.parentCategoryId ? category.id : null,
          expenseType: "VARIABLE",
        });
      } else {
        await incomeRepository.create(tx, { ...common, categoryId: category.parentCategoryId ?? category.id });
      }
      imported += 1;
    }

    const result = { imported, duplicates: preview.summary.duplicates, errors: preview.summary.errors };
    if (imported > 0) {
      await recordAudit(tx, {
        organizationId: input.organizationId,
        actorUserId: input.actorUserId,
        action: "IMPORT_COMPLETED",
        entityType: "Account",
        entityId: input.accountId,
        after: result,
      });
    }
    return result;
  },
};
