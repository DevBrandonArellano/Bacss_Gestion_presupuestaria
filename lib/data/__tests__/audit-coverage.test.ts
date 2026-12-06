import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Métodos de repositorio que escriben sin `recordAudit`, cada uno con su razón.
 * Cualquier otro método que escriba debe auditar en la misma transacción; un
 * método nuevo que escriba sin auditar hace fallar este test.
 */
const EXEMPT: Record<string, string> = {
  "alerts-repository.syncBudgetAlerts": "Lo genera el sistema (cron), no un usuario; la alerta misma es el registro.",
  "notification-repository.markRead": "Estado personal de la bandeja de cada usuario, no un dato de la organización.",
  "notification-repository.markAllRead": "Estado personal de la bandeja de cada usuario, no un dato de la organización.",
  "notification-repository.archive": "Estado personal de la bandeja de cada usuario, no un dato de la organización.",
  "notification-repository.savePreferences": "Preferencias personales del usuario, no un dato de la organización.",
  "recurring-repository.materialize":
    "El movimiento se crea con expense/income-repository.create, que audita; aquí solo se marca la ocurrencia como confirmada.",
  "recurring-repository.runDue": "Contabilidad del cron diario (ocurrencias pendientes); los movimientos que materializa se auditan al crearse.",
};

const MUTATION = /\btx\.\w+\.(create|createMany|update|updateMany|delete|deleteMany|upsert)\(/;
const dir = path.join(process.cwd(), "lib", "data", "repositories");

/** `archivo.método` → cuerpo, para los métodos de los objetos exportados de cada repositorio. */
function methods(): Map<string, string> {
  const result = new Map<string, string>();
  for (const file of readdirSync(dir).filter((f) => f.endsWith(".ts"))) {
    const source = readFileSync(path.join(dir, file), "utf8").replace(/\r\n/g, "\n");
    // Métodos de los objetos exportados (`  async x(`) y funciones de módulo (`async function x(`).
    const starts = [...source.matchAll(/^(?: {2}async |(?:export )?async function )(\w+)\(/gm)];
    starts.forEach((match, index) => {
      const end = starts[index + 1]?.index ?? source.length;
      result.set(`${file.replace(/\.ts$/, "")}.${match[1]}`, source.slice(match.index, end));
    });
  }
  return result;
}

describe("cobertura de auditoría", () => {
  const all = methods();

  it("encuentra los repositorios (el parser no quedó vacío)", () => {
    expect(all.size).toBeGreaterThan(40);
  });

  it("todo método que escribe audita, o está exento con una razón", () => {
    const missing = [...all]
      .filter(([name, body]) => MUTATION.test(body) && !/recordAudit\(/.test(body) && !(name in EXEMPT))
      .map(([name]) => name);
    expect(missing).toEqual([]);
  });

  it("las exenciones siguen existiendo y escribiendo (no quedan entradas muertas)", () => {
    for (const name of Object.keys(EXEMPT)) {
      expect(all.has(name), `${name} ya no existe`).toBe(true);
      expect(MUTATION.test(all.get(name)!), `${name} ya no escribe`).toBe(true);
    }
  });
});

describe("textos de la auditoría", () => {
  it("cada tipo de entidad que se audita tiene nombre legible", async () => {
    const { AUDIT_ENTITY_LABELS } = await import("@/lib/data/audit-labels");
    const used = new Set<string>();
    for (const file of readdirSync(dir).filter((f) => f.endsWith(".ts"))) {
      for (const match of readFileSync(path.join(dir, file), "utf8").matchAll(/entityType: "(\w+)"/g)) used.add(match[1]);
    }
    expect([...used].filter((type) => !(type in AUDIT_ENTITY_LABELS))).toEqual([]);
  });
});
