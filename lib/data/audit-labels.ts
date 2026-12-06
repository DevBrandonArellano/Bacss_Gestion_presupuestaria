import type { AuditAction } from "@/lib/data/audit";

/** Texto de cada acción auditada para la página /auditoria. `Record` exhaustivo: una acción nueva sin texto no compila. */
export const AUDIT_ACTION_LABELS: Record<AuditAction, string> = {
  BUDGET_REALLOCATION_APPLIED: "Aplicó una redistribución",
  EXPENSE_CREATED: "Registró un gasto",
  EXPENSE_UPDATED: "Editó un gasto",
  EXPENSE_DELETED: "Eliminó un gasto",
  INCOME_CREATED: "Registró un ingreso",
  INCOME_UPDATED: "Editó un ingreso",
  INCOME_DELETED: "Eliminó un ingreso",
  TRANSFER_CREATED: "Registró una transferencia",
  TRANSFER_UPDATED: "Editó una transferencia",
  TRANSFER_DELETED: "Eliminó una transferencia",
  BUDGET_CREATED: "Creó un presupuesto",
  BUDGET_UPDATED: "Editó un presupuesto",
  BUDGET_DELETED: "Eliminó un presupuesto",
  ACCOUNT_CREATED: "Creó una cuenta",
  ACCOUNT_UPDATED: "Editó una cuenta",
  ACCOUNT_ARCHIVED: "Archivó una cuenta",
  ACCOUNT_RESTORED: "Restauró una cuenta",
  GOAL_CREATED: "Creó una meta",
  GOAL_UPDATED: "Editó una meta",
  GOAL_DELETED: "Eliminó una meta",
  GOAL_CONTRIBUTION_ADDED: "Registró un aporte a una meta",
  GOAL_CONTRIBUTION_DELETED: "Borró un aporte de una meta",
  RECURRING_RULE_CREATED: "Creó una regla recurrente",
  RECURRING_RULE_PAUSED: "Pausó una regla recurrente",
  RECURRING_RULE_RESUMED: "Reanudó una regla recurrente",
  RECURRING_RULE_DELETED: "Eliminó una regla recurrente",
  RECURRING_OCCURRENCE_SKIPPED: "Omitió un movimiento recurrente",
  CATEGORY_RULE_CREATED: "Creó una regla de categoría",
  CATEGORY_RULE_DELETED: "Borró una regla de categoría",
  IMPORT_COMPLETED: "Importó un extracto",
  SCENARIO_CREATED: "Guardó un escenario",
  SCENARIO_DELETED: "Borró un escenario",
  ORGANIZATION_CREATED: "Creó la organización",
  INVITATION_CREATED: "Invitó a una persona",
  INVITATION_REVOKED: "Revocó una invitación",
  INVITATION_ACCEPTED: "Aceptó una invitación",
  MEMBER_ROLE_CHANGED: "Cambió el rol de un miembro",
  MEMBER_REMOVED: "Quitó a un miembro",
  CATEGORY_CREATED: "Creó una categoría",
  CATEGORY_DEACTIVATED: "Desactivó una categoría",
};

/** Nombre legible del tipo de entidad (filtro y tabla). */
export const AUDIT_ENTITY_LABELS: Record<string, string> = {
  Account: "Cuenta",
  Budget: "Presupuesto",
  BudgetReallocation: "Redistribución",
  Category: "Categoría",
  CategoryRule: "Regla de categoría",
  Expense: "Gasto",
  FinancialGoal: "Meta",
  GoalContribution: "Aporte a meta",
  Income: "Ingreso",
  Invitation: "Invitación",
  Membership: "Miembro",
  Organization: "Organización",
  RecurringOccurrence: "Movimiento recurrente",
  RecurringRule: "Regla recurrente",
  Scenario: "Escenario",
  Transfer: "Transferencia",
};

export function auditActionLabel(action: string): string {
  return AUDIT_ACTION_LABELS[action as AuditAction] ?? action;
}

/** Nombre legible de los campos más comunes en `before`/`after`; los demás se muestran tal cual. */
const AUDIT_FIELD_LABELS: Record<string, string> = {
  amount: "Monto",
  description: "Descripción",
  date: "Fecha",
  name: "Nombre",
  notes: "Notas",
  kind: "Tipo",
  type: "Tipo",
  role: "Rol",
  email: "Email",
  accountId: "Cuenta",
  categoryId: "Categoría",
  subcategoryId: "Subcategoría",
  parentCategoryId: "Categoría padre",
  expenseType: "Tipo de gasto",
  isActive: "Activa",
  isArchived: "Archivada",
  targetAmount: "Monto objetivo",
  targetDate: "Fecha objetivo",
  startDate: "Inicio",
  endDate: "Fin",
  frequency: "Frecuencia",
  openingBalance: "Saldo inicial",
};

export function auditFieldLabel(field: string): string {
  return AUDIT_FIELD_LABELS[field] ?? field;
}
