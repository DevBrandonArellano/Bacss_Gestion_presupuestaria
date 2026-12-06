/**
 * Matriz de permisos por rol (modo empresa). Pura: la usan las Server Actions
 * (autorización real) y la UI (solo para esconder controles).
 */
export const ROLES = ["OWNER", "ADMIN", "FINANCE", "MANAGER", "EMPLOYEE", "VIEWER"] as const;
export type Role = (typeof ROLES)[number];

export const PERMISSIONS = [
  /** Gastos, ingresos, transferencias, importación y confirmar recurrentes. */
  "movements:write",
  /** Presupuestos y redistribuciones. */
  "budgets:write",
  /** Cuentas, categorías, reglas de categoría y reglas recurrentes. */
  "catalog:write",
  "goals:write",
  "scenarios:write",
  /** Invitar, cambiar roles y quitar miembros. */
  "members:manage",
  "audit:read",
] as const;
export type Permission = (typeof PERMISSIONS)[number];

const MATRIX: Record<Role, readonly Permission[]> = {
  OWNER: PERMISSIONS,
  ADMIN: PERMISSIONS,
  FINANCE: ["movements:write", "budgets:write", "catalog:write", "goals:write", "scenarios:write"],
  MANAGER: ["movements:write", "budgets:write", "scenarios:write"],
  EMPLOYEE: ["movements:write"],
  VIEWER: [],
};

export const ROLE_LABELS: Record<Role, string> = {
  OWNER: "Propietario",
  ADMIN: "Administrador",
  FINANCE: "Finanzas",
  MANAGER: "Responsable",
  EMPLOYEE: "Empleado",
  VIEWER: "Visor",
};

export const PERMISSION_LABELS: Record<Permission, string> = {
  "movements:write": "registrar o cambiar movimientos",
  "budgets:write": "cambiar presupuestos",
  "catalog:write": "cambiar cuentas, categorías y reglas",
  "goals:write": "cambiar metas",
  "scenarios:write": "guardar o borrar escenarios",
  "members:manage": "gestionar miembros e invitaciones",
  "audit:read": "ver la auditoría",
};

export function can(role: Role, permission: Permission): boolean {
  return MATRIX[role].includes(permission);
}

/** Roles que `actor` puede dar al invitar o al cambiar un rol. */
export function assignableRoles(actor: Role): Role[] {
  if (actor === "OWNER") return [...ROLES];
  if (actor === "ADMIN") return ROLES.filter((r) => r !== "OWNER" && r !== "ADMIN");
  return [];
}

/** Si `actor` puede cambiar el rol de `target` o quitarlo de la organización. */
export function canManageMember(actor: { role: Role; userId: string }, target: { role: Role; userId: string }): boolean {
  if (actor.userId === target.userId || !can(actor.role, "members:manage")) return false;
  return assignableRoles(actor.role).includes(target.role);
}
