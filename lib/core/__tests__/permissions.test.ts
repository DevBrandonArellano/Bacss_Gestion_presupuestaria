import { describe, expect, it } from "vitest";
import { assignableRoles, can, canManageMember, PERMISSIONS, ROLES, type Permission, type Role } from "@/lib/core/permissions";

/** La matriz esperada, escrita a mano: si alguien cambia permissions.ts sin querer, esto falla. */
const EXPECTED: Record<Role, Permission[]> = {
  OWNER: [...PERMISSIONS],
  ADMIN: [...PERMISSIONS],
  FINANCE: ["movements:write", "budgets:write", "catalog:write", "goals:write", "scenarios:write"],
  MANAGER: ["movements:write", "budgets:write", "scenarios:write"],
  EMPLOYEE: ["movements:write"],
  VIEWER: [],
};

describe("can", () => {
  for (const role of ROLES) {
    for (const permission of PERMISSIONS) {
      const allowed = EXPECTED[role].includes(permission);
      it(`${role} ${allowed ? "puede" : "no puede"} ${permission}`, () => {
        expect(can(role, permission)).toBe(allowed);
      });
    }
  }
});

describe("assignableRoles", () => {
  it("OWNER asigna cualquier rol; ADMIN solo roles por debajo de él; el resto, ninguno", () => {
    expect(assignableRoles("OWNER")).toEqual(["OWNER", "ADMIN", "FINANCE", "MANAGER", "EMPLOYEE", "VIEWER"]);
    expect(assignableRoles("ADMIN")).toEqual(["FINANCE", "MANAGER", "EMPLOYEE", "VIEWER"]);
    expect(assignableRoles("FINANCE")).toEqual([]);
    expect(assignableRoles("VIEWER")).toEqual([]);
  });
});

describe("canManageMember", () => {
  it("nadie se gestiona a sí mismo; ADMIN no toca a OWNER ni a otro ADMIN; OWNER gestiona a todos", () => {
    expect(canManageMember({ role: "OWNER", userId: "a" }, { role: "OWNER", userId: "a" })).toBe(false);
    expect(canManageMember({ role: "OWNER", userId: "a" }, { role: "OWNER", userId: "b" })).toBe(true);
    expect(canManageMember({ role: "ADMIN", userId: "a" }, { role: "OWNER", userId: "b" })).toBe(false);
    expect(canManageMember({ role: "ADMIN", userId: "a" }, { role: "ADMIN", userId: "b" })).toBe(false);
    expect(canManageMember({ role: "ADMIN", userId: "a" }, { role: "EMPLOYEE", userId: "b" })).toBe(true);
    expect(canManageMember({ role: "FINANCE", userId: "a" }, { role: "VIEWER", userId: "b" })).toBe(false);
  });
});
