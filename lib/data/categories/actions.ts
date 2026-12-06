"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { actionError } from "@/lib/data/action-result";
import { authorize } from "@/lib/data/auth/authorize";
import { categoryRepository } from "@/lib/data/repositories/category-repository";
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
      categoryRepository.create(tx, { organizationId: context.organizationId, actorUserId: context.userId, ...parsed.data }),
    );
  } catch (error) {
    // Solo los errores de dominio llegan al usuario; el resto se registra y se muestra genérico.
    return actionError(error, "No se pudo crear la categoría.");
  }

  revalidatePath("/categorias");
  return { success: true };
}

export async function deactivateCategoryAction(categoryId: string, force: boolean): Promise<CategoryActionState> {
  const access = await authorize("catalog:write");
  if (!access.ok) return access.state;
  const { context } = access;

  const id = z.string().min(1).safeParse(categoryId);
  if (!id.success) return { error: "Falta el identificador de la categoría." };

  try {
    await withOrgContext(context.organizationId, (tx) =>
      categoryRepository.deactivate(tx, {
        organizationId: context.organizationId,
        actorUserId: context.userId,
        categoryId: id.data,
        force: force === true,
      }),
    );
  } catch (error) {
    // Incluye CategoryHasUsageError (regla de negocio): la UI ofrece confirmar con `force`.
    return actionError(error, "No se pudo desactivar la categoría.");
  }

  revalidatePath("/categorias");
  return { success: true };
}
