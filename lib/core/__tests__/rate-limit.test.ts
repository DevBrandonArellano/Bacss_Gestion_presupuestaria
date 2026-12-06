import { describe, expect, it } from "vitest";
import { decideRateLimit, signInFailureLimits } from "@/lib/core/rate-limit";

const rule = { windowSeconds: 60, max: 3 };

describe("decideRateLimit", () => {
  it("la primera vez cuenta 1", () => {
    expect(decideRateLimit(null, rule, 1_000)).toEqual({ allowed: true, next: { count: 1, lastRequest: 1_000 } });
  });

  it("dentro de la ventana suma hasta el máximo y luego rechaza sin tocar el registro, con el tiempo de espera", () => {
    expect(decideRateLimit({ count: 2, lastRequest: 10_000 }, rule, 20_000)).toEqual({ allowed: true, next: { count: 3, lastRequest: 20_000 } });
    expect(decideRateLimit({ count: 3, lastRequest: 20_000 }, rule, 30_000)).toEqual({ allowed: false, retryAfterSeconds: 50 });
  });

  it("pasada la ventana desde el último intento permitido, vuelve a 1", () => {
    expect(decideRateLimit({ count: 3, lastRequest: 20_000 }, rule, 80_000)).toEqual({ allowed: true, next: { count: 1, lastRequest: 80_000 } });
  });
});

describe("signInFailureLimits", () => {
  it("sin IP de confianza: un contador por cuenta (email normalizado), 10 en 10 minutos", () => {
    expect(signInFailureLimits(" Ana@X.com ", null)).toEqual([{ key: "sign-in:fail:ana@x.com", rule: { windowSeconds: 600, max: 10 } }]);
  });

  it("con IP: estricto por cuenta+IP y uno más alto por cuenta", () => {
    expect(signInFailureLimits("ana@x.com", "1.2.3.4")).toEqual([
      { key: "sign-in:fail:ana@x.com|1.2.3.4", rule: { windowSeconds: 600, max: 10 } },
      { key: "sign-in:fail:ana@x.com", rule: { windowSeconds: 600, max: 50 } },
    ]);
  });
});
