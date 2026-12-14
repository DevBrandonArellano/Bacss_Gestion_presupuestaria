import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { PERMISSIONS, type Permission } from "@/lib/core/permissions";

/**
 * Permiso que exige cada Server Action (`null` = basta la sesión). Si agregas
 * una acción, agrégala acá: el test falla con cualquier acción que no figure o
 * que no pase por `authorize()` con este permiso.
 */
const EXPECTED: Record<string, Permission | null> = {
  createAccountAction: "catalog:write",
  updateAccountAction: "catalog:write",
  archiveAccountAction: "catalog:write",
  restoreAccountAction: "catalog:write",
  createBudgetAction: "budgets:write",
  updateBudgetAction: "budgets:write",
  deleteBudgetAction: "budgets:write",
  createCategoryAction: "catalog:write",
  deactivateCategoryAction: "catalog:write",
  createExpenseAction: "movements:write",
  updateExpenseAction: "movements:write",
  deleteExpenseAction: "movements:write",
  createIncomeAction: "movements:write",
  updateIncomeAction: "movements:write",
  deleteIncomeAction: "movements:write",
  createTransferAction: "movements:write",
  updateTransferAction: "movements:write",
  deleteTransferAction: "movements:write",
  createGoalAction: "goals:write",
  updateGoalAction: "goals:write",
  deleteGoalAction: "goals:write",
  addContributionAction: "goals:write",
  deleteContributionAction: "goals:write",
  previewImportAction: "movements:write",
  commitImportAction: "movements:write",
  createCategoryRuleAction: "catalog:write",
  deleteCategoryRuleAction: "catalog:write",
  markNotificationReadAction: null,
  archiveNotificationAction: null,
  markAllNotificationsReadAction: null,
  saveNotificationPreferencesAction: null,
  applyReallocationAction: "budgets:write",
  createRecurringRuleAction: "catalog:write",
  pauseRecurringRuleAction: "catalog:write",
  resumeRecurringRuleAction: "catalog:write",
  deleteRecurringRuleAction: "catalog:write",
  skipOccurrenceAction: "movements:write",
  confirmOccurrenceAction: "movements:write",
  createScenarioAction: "scenarios:write",
  deleteScenarioAction: "scenarios:write",
  createOrganizationAction: null,
  switchOrganizationAction: null,
  acceptInvitationAction: null,
  inviteMemberAction: "members:manage",
  revokeInvitationAction: "members:manage",
  changeMemberRoleAction: "members:manage",
  removeMemberAction: "members:manage",
};

/**
 * Sin permiso de organización: autenticación (corre sin sesión por definición)
 * e idioma (también se elige en el login; solo toca la cookie y la fila propia
 * del usuario en `users`, nunca datos de una organización).
 */
const EXEMPT_FILES = new Set(["auth", "i18n"]);

const dataDir = path.join(process.cwd(), "lib", "data");
const PERMISSION_LITERAL = `(null|"(?:${PERMISSIONS.join("|")})")`;

function permissionsInFile(source: string): Map<string, Permission | null | "UNAUTHORIZED"> {
  // Helpers locales: `authorize("x")` fijo, o `authorize(permission)` con el permiso como primer argumento.
  const helpers = new Map<string, Permission | null | "PARAM">();
  for (const match of source.matchAll(/^async function (\w+)\(([\s\S]*?)^\}/gm)) {
    const fixed = new RegExp(String.raw`authorize\(${PERMISSION_LITERAL}\)`).exec(match[2]);
    if (fixed) helpers.set(match[1], JSON.parse(fixed[1]));
    else if (/authorize\(permission\)/.test(match[2])) helpers.set(match[1], "PARAM");
  }
  const result = new Map<string, Permission | null | "UNAUTHORIZED">();
  const exports = [...source.matchAll(/^export async function (\w+)\(/gm)];
  exports.forEach((match, index) => {
    const body = source.slice(match.index, exports[index + 1]?.index ?? source.length);
    const direct = new RegExp(String.raw`authorize\(${PERMISSION_LITERAL}\)`).exec(body);
    if (direct) return result.set(match[1], JSON.parse(direct[1]));
    for (const [helper, permission] of helpers) {
      if (permission === "PARAM") {
        const call = new RegExp(String.raw`${helper}\(${PERMISSION_LITERAL}`).exec(body);
        if (call) return result.set(match[1], JSON.parse(call[1]));
      } else if (new RegExp(String.raw`${helper}\(`).test(body)) {
        return result.set(match[1], permission);
      }
    }
    result.set(match[1], "UNAUTHORIZED");
  });
  return result;
}

describe("autorización de Server Actions", () => {
  const found = new Map<string, Permission | null | "UNAUTHORIZED">();
  for (const dir of readdirSync(dataDir, { withFileTypes: true })) {
    if (!dir.isDirectory() || EXEMPT_FILES.has(dir.name)) continue;
    const file = path.join(dataDir, dir.name, "actions.ts");
    let source: string;
    try {
      source = readFileSync(file, "utf8");
    } catch {
      continue;
    }
    it(`${dir.name}/actions.ts no lee la sesión sin autorizar`, () => {
      expect(source).not.toMatch(/getCurrentUserContext/);
    });
    for (const [name, permission] of permissionsInFile(source)) found.set(name, permission);
  }

  it("cada acción exige exactamente el permiso esperado", () => {
    expect(Object.fromEntries(found)).toEqual(EXPECTED);
  });
});
