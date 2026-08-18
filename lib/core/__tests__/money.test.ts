import { describe, expect, it } from "vitest";
import { fromCents, sumCents, toCents } from "@/lib/core/money";

describe("money", () => {
  it("convierte montos decimales a centavos enteros sin errores de float", () => {
    expect(toCents(500)).toBe(50000);
    expect(toCents(19.99)).toBe(1999);
    expect(toCents("15.99")).toBe(1599);
  });

  it("no acumula el error de representación binaria típico de floats", () => {
    // 0.1 y 0.29 no son exactos en binario (0.1*100 ≈ 10.000000000000002,
    // 0.29*100 ≈ 28.999999999999996): el redondeo debe corregirlo.
    expect(toCents(0.1)).toBe(10);
    expect(toCents(0.29)).toBe(29);
  });

  it("convierte centavos de vuelta a monto decimal", () => {
    expect(fromCents(50000)).toBe(500);
    expect(fromCents(1999)).toBe(19.99);
  });

  it("suma varios montos en centavos", () => {
    expect(sumCents(10000, 20000, 5000)).toBe(35000);
    expect(sumCents()).toBe(0);
  });

  it("rechaza montos no numéricos", () => {
    expect(() => toCents(Number.NaN)).toThrow();
  });
});
