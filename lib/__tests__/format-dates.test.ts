import { describe, expect, it } from "vitest";
import { formatRelative, todayDateOnly } from "@/lib/format";

describe("formatRelative", () => {
  const now = new Date("2026-12-06T12:00:00Z");
  const ago = (ms: number) => new Date(now.getTime() - ms);
  const MIN = 60_000;

  it("menos de un minuto es 'hace un momento'", () => {
    expect(formatRelative(ago(20_000), now)).toBe("hace un momento");
  });

  it("minutos, horas y días en singular y plural", () => {
    expect(formatRelative(ago(1 * MIN), now)).toBe("hace 1 minuto");
    expect(formatRelative(ago(45 * MIN), now)).toBe("hace 45 minutos");
    expect(formatRelative(ago(60 * MIN), now)).toBe("hace 1 hora");
    expect(formatRelative(ago(5 * 60 * MIN), now)).toBe("hace 5 horas");
    expect(formatRelative(ago(24 * 60 * MIN), now)).toBe("hace 1 día");
    expect(formatRelative(ago(6 * 24 * 60 * MIN), now)).toBe("hace 6 días");
  });

  it("desde 7 días muestra la fecha", () => {
    expect(formatRelative(new Date("2026-11-20T09:00:00Z"), now)).toBe("20/11/2026");
  });

  it("una fecha futura (reloj desfasado) no muestra tiempos negativos", () => {
    expect(formatRelative(new Date(now.getTime() + 5 * MIN), now)).toBe("hace un momento");
  });
});

describe("todayDateOnly", () => {
  it("toma la fecha local de hoy y la fija a medianoche UTC (mismo criterio que <input type=date>)", () => {
    const local = new Date(2026, 11, 6, 23, 30);
    expect(todayDateOnly(local).toISOString()).toBe("2026-12-06T00:00:00.000Z");
  });
});
