import { describe, expect, it } from "vitest";
import { safeNextPath } from "@/lib/core/safe-redirect";

describe("safeNextPath", () => {
  it("acepta rutas internas", () => {
    expect(safeNextPath("/invitacion/abc.def")).toBe("/invitacion/abc.def");
    expect(safeNextPath("/reportes?desde=2026-01-01")).toBe("/reportes?desde=2026-01-01");
  });

  it("rechaza redirecciones abiertas y valores raros", () => {
    for (const raw of ["https://evil.test", "//evil.test", "/\\evil.test", "/ok\\..\\evil", "javascript:alert(1)", "", null, undefined, "relativa", "/a\nb"]) {
      expect(safeNextPath(raw)).toBe("/");
    }
  });
});
