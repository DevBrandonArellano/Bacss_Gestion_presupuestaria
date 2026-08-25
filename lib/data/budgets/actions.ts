"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getCurrentUserContext } from "@/lib/data/auth/get-current-user-context";
import {
  BudgetAllocationExceedsTotalError,
  budgetRepository,
} from "@/lib/data/repositories/budget-repository";
import { withOrgContext } from "@/lib/data/with-org-context";

export interface BudgetActionState {
  error?: string;
  success?: boolean;
}

const allocationSchema = z.object({
  categoryId: z.string().min(1),
  amount: z.coerce.number().nonnegative(),
});

const createBudgetSchema = z
  .object({
    name: z.string().trim().min(1, "El nombre es obligatorio.").max(80),
    periodType: z.enum(["MONTHLY", "QUARTERLY", "SEMIANNUAL", "ANNUAL", "CUSTOM"]),
    startDate: z.coerce.date(),
    endDate: z.coerce.date(),
    totalAmount: z.coerce.number().positive("El presupuesto total debe ser mayor a 0."),
    allowFlexible: z.boolean(),
    allocations: z.array(allocationSchema),
  })
  .refine((data) => data.endDate > data.startDate, {
    message: "La fecha final debe ser posterior a la inicial.",
    path: ["endDate"],
  });

export async function createBudgetAction(
  _prev: BudgetActionState,
  formData: FormData,
): Promise<BudgetActionState> {
  const context = await getCurrentUserContext();
  if (!context) return { error: "No autenticado." };

  const categoryIds = formData.getAll("categoryId") as string[];
  const amounts = formData.getAll("categoryAmount") as string[];
  const allocations = categoryIds
    .map((categoryId, index) => ({ categoryId, amount: amounts[index] }))
    .filter((allocation) => allocation.categoryId && Number(allocation.amount) > 0);

  const parsed = createBudgetSchema.safeParse({
    name: formData.get("name"),
    periodType: formData.get("periodType"),
    startDate: formData.get("startDate"),
    endDate: formData.get("endDate"),
    totalAmount: formData.get("totalAmount"),
    allowFlexible: formData.get("allowFlexible") === "on",
    allocations,
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Datos inválidos." };
  }

  try {
    await withOrgContext(context.organizationId, (tx) =>
      budgetRepository.create(tx, {
        organizationId: context.organizationId,
        name: parsed.data.name,
        periodType: parsed.data.periodType,
        startDate: parsed.data.startDate,
        endDate: parsed.data.endDate,
        totalAmount: parsed.data.totalAmount,
        allowFlexible: parsed.data.allowFlexible,
        allocations: parsed.data.allocations.map((allocation) => ({
          categoryId: allocation.categoryId,
          amount: allocation.amount,
          allocationType: "FIXED",
        })),
      }),
    );
  } catch (error) {
    if (error instanceof BudgetAllocationExceedsTotalError) {
      return { error: error.message };
    }
    return { error: error instanceof Error ? error.message : "No se pudo crear el presupuesto." };
  }

  revalidatePath("/presupuestos");
  return { success: true };
}
