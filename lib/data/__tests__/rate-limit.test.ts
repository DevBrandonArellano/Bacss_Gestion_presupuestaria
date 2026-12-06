import { describe, expect, it } from "vitest";
import { consumeRateLimit, peekRateLimit, resetRateLimit, trustedClientIp } from "@/lib/data/auth/rate-limit";

const runDbTests = process.env.RUN_DB_TESTS === "true";
const rule = { windowSeconds: 60, max: 3 };

describe.runIf(runDbTests)("consumeRateLimit", () => {
  it("permite hasta el máximo, luego rechaza con espera, y se libera al vencer la ventana", async () => {
    const key = `test:${crypto.randomUUID()}`;
    const t0 = 1_000_000;
    for (let i = 0; i < 3; i++) expect(await consumeRateLimit(key, rule, t0 + i)).toEqual({ allowed: true });
    expect(await consumeRateLimit(key, rule, t0 + 10_000)).toEqual({ allowed: false, retryAfterSeconds: 51 });
    expect(await consumeRateLimit(key, rule, t0 + 2 + 60_000)).toEqual({ allowed: true });
  });

  it("es atómico: 10 intentos simultáneos dejan pasar exactamente el máximo", async () => {
    const key = `test:${crypto.randomUUID()}`;
    const results = await Promise.all(Array.from({ length: 10 }, () => consumeRateLimit(key, rule, 5_000_000)));
    expect(results.filter((r) => r.allowed)).toHaveLength(3);
  });

  it("consultar no consume; reiniciar libera el bloqueo", async () => {
    const key = `test:${crypto.randomUUID()}`;
    expect(await peekRateLimit(key, rule, 1_000)).toEqual({ allowed: true });
    for (let i = 0; i < 3; i++) await consumeRateLimit(key, rule, 1_000);
    expect(await peekRateLimit(key, rule, 2_000)).toEqual({ allowed: false, retryAfterSeconds: 59 });
    expect(await peekRateLimit(key, rule, 2_000)).toEqual({ allowed: false, retryAfterSeconds: 59 });
    await resetRateLimit(key);
    expect(await peekRateLimit(key, rule, 2_000)).toEqual({ allowed: true });
  });
});

describe("trustedClientIp", () => {
  it("sin proxy de confianza ignora x-forwarded-for (lo escribe el cliente)", () => {
    expect(trustedClientIp(new Headers({ "x-forwarded-for": "6.6.6.6" }))).toBeNull();
  });

  it("con TRUSTED_PROXY_IP_HEADER usa ese header", () => {
    process.env.TRUSTED_PROXY_IP_HEADER = "X-Real-IP";
    try {
      expect(trustedClientIp(new Headers({ "x-real-ip": "1.2.3.4", "x-forwarded-for": "6.6.6.6" }))).toBe("1.2.3.4");
    } finally {
      delete process.env.TRUSTED_PROXY_IP_HEADER;
    }
  });
});
