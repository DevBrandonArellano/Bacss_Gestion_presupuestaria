import { describe, expect, it } from "vitest";
import {
  ALERT_TYPES,
  CONFIGURABLE_CHANNELS,
  buildPreferenceMatrix,
  defaultEnabled,
  resolvePreference,
} from "@/lib/core/notifications/preference-matrix";

describe("defaultEnabled", () => {
  it("dentro de la app se avisa por defecto; los canales externos son opt-in", () => {
    expect(defaultEnabled("INAPP")).toBe(true);
    expect(defaultEnabled("EMAIL")).toBe(false);
    expect(defaultEnabled("WHATSAPP")).toBe(false);
    expect(defaultEnabled("PUSH")).toBe(false);
  });
});

describe("resolvePreference", () => {
  const rows = [
    { channel: "INAPP" as const, alertType: "IDLE", enabled: false },
    { channel: "EMAIL" as const, alertType: "THRESHOLD", enabled: true },
  ];

  it("una fila guardada gana sobre el valor por defecto", () => {
    expect(resolvePreference(rows, "INAPP", "IDLE")).toBe(false);
    expect(resolvePreference(rows, "EMAIL", "THRESHOLD")).toBe(true);
  });

  it("sin fila usa el valor por defecto del canal", () => {
    expect(resolvePreference(rows, "INAPP", "THRESHOLD")).toBe(true);
    expect(resolvePreference(rows, "EMAIL", "PROJECTION")).toBe(false);
  });
});

describe("buildPreferenceMatrix", () => {
  it("devuelve una celda por tipo de alerta × canal configurable, con los defaults aplicados", () => {
    const matrix = buildPreferenceMatrix([{ channel: "EMAIL", alertType: "PROJECTION", enabled: true }]);
    expect(matrix).toHaveLength(ALERT_TYPES.length);
    expect(matrix.map((row) => row.alertType)).toEqual(ALERT_TYPES.map((t) => t.value));
    const projection = matrix.find((row) => row.alertType === "PROJECTION")!;
    expect(projection.channels).toEqual({ INAPP: true, EMAIL: true });
    const idle = matrix.find((row) => row.alertType === "IDLE")!;
    expect(idle.channels).toEqual({ INAPP: true, EMAIL: false });
    expect(Object.keys(idle.channels)).toEqual([...CONFIGURABLE_CHANNELS]);
  });
});
