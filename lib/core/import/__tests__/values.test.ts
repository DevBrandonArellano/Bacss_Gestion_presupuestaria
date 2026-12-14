import { describe, expect, it } from "vitest";
import { normalizeText, parseAmountCents, parseDateOnly } from "@/lib/core/import/values";

describe("parseAmountCents", () => {
  it.each([
    ["12.50", 1250],
    ["-12.50", -1250],
    ["12,50", 1250],
    ["-1.234,56", -123456],
    ["1,234.56", 123456],
    ["$ 1.234,56", 123456],
    ["(45.00)", -4500],
    ["1234", 123400],
    ["1.234", 123400], // un solo punto con 3 decimales = separador de miles
    ["0,5", 50],
    ["USD -7", -700],
  ])("%s → %d centavos", (raw, cents) => {
    expect(parseAmountCents(raw)).toBe(cents);
  });

  it.each(["", "abc", "1,2,3.4.5", "--5"])("%s no es un monto", (raw) => {
    expect(parseAmountCents(raw)).toBeNull();
  });
});

describe("parseDateOnly", () => {
  const iso = (date: Date | null) => date?.toISOString().slice(0, 10) ?? null;

  it("acepta dd/mm/aaaa, dd-mm-aaaa, dd.mm.aaaa, d/m/aa e ISO aaaa-mm-dd", () => {
    expect(iso(parseDateOnly("31/12/2026"))).toBe("2026-12-31");
    expect(iso(parseDateOnly("1-2-2026"))).toBe("2026-02-01");
    expect(iso(parseDateOnly("05.03.2026"))).toBe("2026-03-05");
    expect(iso(parseDateOnly("5/3/26"))).toBe("2026-03-05");
    expect(iso(parseDateOnly("2026-12-31"))).toBe("2026-12-31");
    expect(iso(parseDateOnly("2026-12-31T10:00:00"))).toBe("2026-12-31");
  });

  it("rechaza fechas imposibles en vez de desbordarlas al mes siguiente", () => {
    expect(parseDateOnly("31/02/2026")).toBeNull();
    expect(parseDateOnly("2026-13-01")).toBeNull();
    expect(parseDateOnly("ayer")).toBeNull();
  });
});

describe("normalizeText", () => {
  it("minúsculas, sin tildes y con espacios colapsados", () => {
    expect(normalizeText("  Café   PERÚ  Ñandú ")).toBe("cafe peru nandu");
  });
});
