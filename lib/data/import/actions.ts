"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { PreviewStatus } from "@/lib/core/import/preview";
import { actionError, validationError, type ActionState, ruleError } from "@/lib/data/action-result";
import { authorize } from "@/lib/data/auth/authorize";
import { categoryRuleRepository, importRepository } from "@/lib/data/repositories/import-repository";
import { withOrgContext } from "@/lib/data/with-org-context";
import { getI18n } from "@/lib/i18n/server";
import { interpolate } from "@/lib/i18n/translate";

export type { ActionState };

// Un select vacío llega como "": z.coerce lo convertiría en 0 (la primera columna) sin avisar.
const column = z
  .string({ error: "importColumns" })
  .regex(/^\d{1,3}$/,"importColumns")
  .transform(Number);

const previewSchema = z.object({
  text: z.string().min(1, "selectCsv"),
  mapping: z
    .object({ date: column, description: column, amount: column, hasHeader: z.boolean() })
    .refine((m) => new Set([m.date, m.description, m.amount]).size === 3, "importDistinctColumns"),
  signMode: z.enum(["SIGNED", "ALL_EXPENSES"]),
});

function readPreviewFields(formData: FormData) {
  return previewSchema.safeParse({
    text: formData.get("text"),
    mapping: {
      date: formData.get("dateColumn"),
      description: formData.get("descriptionColumn"),
      amount: formData.get("amountColumn"),
      hasHeader: formData.get("hasHeader") === "on",
    },
    signMode: formData.get("signMode"),
  });
}

/** Fila de la vista previa lista para el navegador (fechas como texto, montos en número). */
export interface PreviewRowView {
  line: number;
  status: PreviewStatus;
  error: string | null;
  date: string | null;
  description: string;
  kind: "EXPENSE" | "INCOME" | null;
  amount: number | null;
  suggestedCategoryId: string | null;
}

export type PreviewState = ActionState & {
  rows?: PreviewRowView[];
  summary?: { ok: number; duplicates: number; errors: number };
};

export async function previewImportAction(_prev: PreviewState, formData: FormData): Promise<PreviewState> {
  const access = await authorize("movements:write");
  if (!access.ok) return access.state;
  const { context } = access;
  const parsed = readPreviewFields(formData);
  if (!parsed.success) return validationError(parsed.error.issues);

  try {
    const preview = await withOrgContext(context.organizationId, (tx) =>
      importRepository.preview(tx, context.organizationId, parsed.data),
    );
    const { d } = await getI18n();
    return {
      success: true,
      summary: preview.summary,
      rows: preview.rows.map((row) => ({
        line: row.line,
        status: row.status,
        error: row.errorCode ? interpolate(d.importer.rowErrors[row.errorCode], { value: row.errorValue ?? "" }) : null,
        date: row.date ? row.date.toISOString().slice(0, 10) : null,
        description: row.description,
        kind: row.kind,
        amount: row.amountCents === null ? null : row.amountCents / 100,
        suggestedCategoryId: row.suggestedCategoryId,
      })),
    };
  } catch (error) {
    return actionError(error, "No se pudo leer el archivo.");
  }
}

export type CommitState = ActionState & { result?: { imported: number; duplicates: number; errors: number } };

export async function commitImportAction(_prev: CommitState, formData: FormData): Promise<CommitState> {
  const access = await authorize("movements:write");
  if (!access.ok) return access.state;
  const { context } = access;
  const parsed = readPreviewFields(formData);
  if (!parsed.success) return validationError(parsed.error.issues);
  const extra = z
    .object({
      accountId: z.string().min(1, "selectImportAccount"),
      defaultExpenseCategoryId: z.string().min(1).nullable(),
      defaultIncomeCategoryId: z.string().min(1).nullable(),
    })
    .safeParse({
      accountId: formData.get("accountId"),
      defaultExpenseCategoryId: formData.get("defaultExpenseCategoryId") || null,
      defaultIncomeCategoryId: formData.get("defaultIncomeCategoryId") || null,
    });
  if (!extra.success) return validationError(extra.error.issues);

  // Una categoría por fila: campos `category:<línea>`.
  const categoryOverrides: Record<number, string> = {};
  for (const [key, value] of formData.entries()) {
    const match = /^category:(\d+)$/.exec(key);
    if (match && typeof value === "string" && value !== "") categoryOverrides[Number(match[1])] = value;
  }

  try {
    const result = await withOrgContext(context.organizationId, (tx) =>
      importRepository.commit(tx, {
        organizationId: context.organizationId,
        actorUserId: context.userId,
        ...parsed.data,
        ...extra.data,
        categoryOverrides,
      }),
    );
    revalidatePath("/gastos");
    revalidatePath("/ingresos");
    revalidatePath("/cuentas", "layout");
    revalidatePath("/");
    return { success: true, result };
  } catch (error) {
    return actionError(error, "No se pudo importar el archivo.");
  }
}

export async function createCategoryRuleAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const access = await authorize("catalog:write");
  if (!access.ok) return access.state;
  const { context } = access;
  const parsed = z
    .object({
      pattern: z.string().trim().min(1, "patternRequired").max(100),
      categoryId: z.string().min(1, "chooseCategory"),
    })
    .safeParse({ pattern: formData.get("pattern"), categoryId: formData.get("categoryId") });
  if (!parsed.success) return validationError(parsed.error.issues);

  try {
    await withOrgContext(context.organizationId, (tx) =>
      categoryRuleRepository.create(tx, { organizationId: context.organizationId, actorUserId: context.userId, ...parsed.data }),
    );
  } catch (error) {
    return actionError(error, "No se pudo crear la regla.");
  }
  revalidatePath("/importar");
  return { success: true };
}

export async function deleteCategoryRuleAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const access = await authorize("catalog:write");
  if (!access.ok) return access.state;
  const { context } = access;
  const id = z.string().min(1).safeParse(formData.get("id"));
  if (!id.success) return ruleError("missingId");

  try {
    await withOrgContext(context.organizationId, (tx) =>
      categoryRuleRepository.delete(tx, { organizationId: context.organizationId, actorUserId: context.userId, id: id.data }),
    );
  } catch (error) {
    return actionError(error, "No se pudo borrar la regla.");
  }
  revalidatePath("/importar");
  return { success: true };
}
