import { z } from "zod";

/**
 * Plantilla de una regla recurrente (`RecurringRule.templateData`). Se valida
 * al crear la regla y otra vez al generar cada movimiento: el JSON guardado
 * nunca se usa sin pasar por aquí.
 */
const base = {
  amount: z.number().positive("El monto debe ser mayor que cero.").max(1_000_000_000),
  description: z.string().trim().min(1, "La descripción es obligatoria.").max(200),
  accountId: z.string().min(1, "Selecciona una cuenta."),
  categoryId: z.string().min(1, "Selecciona una categoría."),
};

export const expenseTemplateSchema = z.object({
  ...base,
  subcategoryId: z.string().min(1).nullable().default(null),
});

export const incomeTemplateSchema = z.object(base);

export type ExpenseTemplate = z.infer<typeof expenseTemplateSchema>;
export type IncomeTemplate = z.infer<typeof incomeTemplateSchema>;

export type RecurringTemplate =
  | { type: "EXPENSE"; template: ExpenseTemplate }
  | { type: "INCOME"; template: IncomeTemplate };

export function parseTemplate(type: "EXPENSE" | "INCOME", data: unknown): RecurringTemplate {
  return type === "EXPENSE"
    ? { type, template: expenseTemplateSchema.parse(data) }
    : { type, template: incomeTemplateSchema.parse(data) };
}

/** Como `parseTemplate`, sin lanzar: para validar lo que llega de un formulario. */
export function safeParseTemplate(
  type: "EXPENSE" | "INCOME",
  data: unknown,
): { success: true; data: RecurringTemplate } | { success: false; issues: z.core.$ZodIssue[] } {
  if (type === "EXPENSE") {
    const result = expenseTemplateSchema.safeParse(data);
    return result.success ? { success: true, data: { type, template: result.data } } : { success: false, issues: result.error.issues };
  }
  const result = incomeTemplateSchema.safeParse(data);
  return result.success ? { success: true, data: { type, template: result.data } } : { success: false, issues: result.error.issues };
}
