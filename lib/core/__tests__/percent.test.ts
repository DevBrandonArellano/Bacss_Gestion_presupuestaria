import { describe, expect, it } from "vitest";
import { displayPercent } from "@/lib/core/percent";

describe("displayPercent", () => {
  it("trunca: nunca muestra un umbral que el estado real no cruzó", () => {
    // 90 / 105.89 = 84.99% → ATTENTION (umbral de riesgo 85%). Redondear
    // mostraría "85%" junto a un estado que no es RISK.
    expect(displayPercent(84.99)).toBe(84);
    expect(displayPercent(85.71)).toBe(85);
    expect(displayPercent(99.99)).toBe(99);
  });

  it("no pierde un punto por el error de coma flotante", () => {
    // (29 / 100) * 100 === 28.999999999999996 en JavaScript.
    expect(displayPercent((29 / 100) * 100)).toBe(29);
    expect(displayPercent((57 / 100) * 100)).toBe(57);
  });

  it("deja intactos los enteros y los no finitos", () => {
    expect(displayPercent(85)).toBe(85);
    expect(displayPercent(0)).toBe(0);
    expect(displayPercent(Infinity)).toBe(Infinity);
  });
});
