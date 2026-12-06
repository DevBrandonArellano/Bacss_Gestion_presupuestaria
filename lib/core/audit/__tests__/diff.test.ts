import { describe, expect, it } from "vitest";
import { diffAuditValues } from "@/lib/core/audit/diff";

describe("diffAuditValues", () => {
  it("lista solo los campos que cambian, con su valor antes y después", () => {
    expect(diffAuditValues({ amount: 10, description: "Pan", accountId: "a" }, { amount: 12.5, description: "Pan", accountId: "a" })).toEqual([
      { field: "amount", before: "10", after: "12.5" },
    ]);
  });

  it("alta (sin antes) y baja (sin después): todos los campos, con el lado vacío en null", () => {
    expect(diffAuditValues(null, { name: "Salud", kind: "EXPENSE" })).toEqual([
      { field: "kind", before: null, after: "EXPENSE" },
      { field: "name", before: null, after: "Salud" },
    ]);
    expect(diffAuditValues({ name: "Salud" }, undefined)).toEqual([{ field: "name", before: "Salud", after: null }]);
  });

  it("objetos anidados y listas se comparan y muestran como JSON; un valor que no es objeto se muestra entero", () => {
    expect(diffAuditValues({ categories: { a: 1 } }, { categories: { a: 2 } })).toEqual([
      { field: "categories", before: '{"a":1}', after: '{"a":2}' },
    ]);
    expect(diffAuditValues("viejo", "nuevo")).toEqual([{ field: "valor", before: '"viejo"', after: '"nuevo"' }]);
    expect(diffAuditValues({ a: 1 }, { a: 1 })).toEqual([]);
  });
});
