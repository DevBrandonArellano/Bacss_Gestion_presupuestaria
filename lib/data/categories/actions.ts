"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { authorize } from "@/lib/data/auth/authorize";
import { CategoryHasUsageError, categoryRepository } from "@/lib/data/repositories/category-repository";
import { withOrgContext } from "@/lib/data/with-org-context";

export interface CategoryActionState {
  error?: string;
  success?: boolean;
}

const createCategorySchema = z.object({
  name: z.string().trim().min(1, "El nombre es obligatorio.").max(80),
  kind: z.enum(["EXPENSE", "INCOME"]),
  // Los ids no son necesariamente UUID (los datos de seed usan ids deterministas),
  // así que solo validamos que sea un string no vacío.
  parentCategoryId: z.string().min(1).nullable(),
});

export async function createCategoryAction(
  _prev: CategoryActionState,
  formData: FormData,
): Promise<CategoryActionState> {
  const access = await authorize("catalog:write");
  if (!access.ok) return access.state;
  const { context } = access;

  const parsed = createCategorySchema.safeParse({
    name: formData.get("name"),
    kind: formData.get("kind") || "EXPENSE",
    parentCategoryId: formData.get("parentCategoryId") || null,
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Datos inválidos." };
  }

  try {
    await withOrgContext(context.organizationId, (tx) =>
      categoryRepository.create(tx, { organizationId: context.organizationId, ...parsed.data }),
    );
  } catch (error) {
    return { error: error instanceof Error ? error.message : "No se pudo crear la categoría." };
  }

  revalidatePath("/categorias");
  return { success: true };
}

export async function deactivateCategoryAction(categoryId: string, force: boolean): Promise<CategoryActionState> {
  const access = await authorize("catalog:write");
  if (!access.ok) return access.state;
  const { context } = access;

  try {
    await withOrgContext(context.organizationId, (tx) =>
      categoryRepository.deactivate(tx, context.organizationId, categoryId, force),
    );
  } catch (error) {
    if (error instanceof CategoryHasUsageError) {
      return { error: error.message };
    }
    return { error: "No se pudo desactivar la categoría." };
  }

  revalidatePath("/categorias");
  return { success: true };
}
