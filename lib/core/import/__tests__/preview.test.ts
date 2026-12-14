import { describe, expect, it } from "vitest";
import { buildImportPreview, guessMapping, movementFingerprint } from "@/lib/core/import/preview";

const d = (iso: string) => new Date(`${iso}T00:00:00Z`);

describe("guessMapping", () => {
  it("reconoce encabezados habituales en español e inglés", () => {
    expect(guessMapping(["Fecha", "Concepto", "Importe", "Saldo"])).toEqual({ date: 0, description: 1, amount: 2 });
    expect(guessMapping(["Descripción", "Valor", "Fecha operación"])).toEqual({ date: 2, description: 0, amount: 1 });
    expect(guessMapping(["date", "details", "amount"])).toEqual({ date: 0, description: 1, amount: 2 });
  });

  it("sin coincidencias devuelve null en la columna", () => {
    expect(guessMapping(["a", "b"])).toEqual({ date: null, description: null, amount: null });
  });
});

describe("buildImportPreview", () => {
  const rows = [
    ["Fecha", "Concepto", "Importe"],
    ["01/12/2026", "Supermercado La Favorita", "-45,20"],
    ["02/12/2026", "Pago nómina ACME", "1.500,00"],
    ["03/12/2026", "NETFLIX.COM", "-9,99"],
    ["03/12/2026", "NETFLIX.COM", "-9,99"], // repetida en el mismo archivo
    ["31/02/2026", "Fecha imposible", "-1"],
    ["04/12/2026", "Monto vacío", ""],
    ["05/12/2026", "Ya registrado", "-20"],
  ];
  const mapping = { date: 0, description: 1, amount: 2, hasHeader: true };
  const existing = new Set([movementFingerprint("EXPENSE", d("2026-12-05"), 2000, "ya  REGISTRADO")]);
  const rules = [
    { pattern: "favorita", categoryId: "cat-super", kind: "EXPENSE" as const },
    { pattern: "netflix", categoryId: "cat-subs", kind: "EXPENSE" as const },
    { pattern: "nómina", categoryId: "cat-salario", kind: "INCOME" as const },
    { pattern: "pago", categoryId: "cat-otros", kind: "EXPENSE" as const }, // no aplica a un ingreso
  ];

  it("con montos con signo: negativos son gastos y positivos ingresos; aplica reglas, marca duplicados y errores por fila", () => {
    const preview = buildImportPreview({ rows, mapping, signMode: "SIGNED", existingFingerprints: existing, rules });
    expect(preview.rows.map((r) => [r.line, r.status, r.kind, r.amountCents, r.suggestedCategoryId])).toEqual([
      [2, "OK", "EXPENSE", 4520, "cat-super"],
      [3, "OK", "INCOME", 150000, "cat-salario"],
      [4, "OK", "EXPENSE", 999, "cat-subs"],
      [5, "DUPLICATE", "EXPENSE", 999, "cat-subs"],
      [6, "ERROR", null, null, null],
      [7, "ERROR", null, null, null],
      [8, "DUPLICATE", "EXPENSE", 2000, null],
    ]);
    expect(preview.rows[4].error).toBe("Fecha inválida: «31/02/2026».");
    expect(preview.rows[5].error).toBe("Monto inválido: «».");
    expect(preview.summary).toEqual({ ok: 3, duplicates: 2, errors: 2 });
  });

  it("modo 'todo es gasto' toma el valor absoluto", () => {
    const preview = buildImportPreview({
      rows: [["01/12/2026", "Café", "3,50"]],
      mapping: { date: 0, description: 1, amount: 2, hasHeader: false },
      signMode: "ALL_EXPENSES",
      existingFingerprints: new Set(),
      rules: [],
    });
    expect(preview.rows[0]).toMatchObject({ line: 1, status: "OK", kind: "EXPENSE", amountCents: 350 });
  });

  it("monto cero y descripción vacía son errores; la regla más específica (más larga) gana", () => {
    const preview = buildImportPreview({
      rows: [
        ["01/12/2026", "Uber Eats pedido", "-12"],
        ["01/12/2026", "", "-5"],
        ["01/12/2026", "Algo", "0"],
      ],
      mapping: { date: 0, description: 1, amount: 2, hasHeader: false },
      signMode: "SIGNED",
      existingFingerprints: new Set(),
      rules: [
        { pattern: "uber", categoryId: "cat-transporte", kind: "EXPENSE" },
        { pattern: "uber eats", categoryId: "cat-comida", kind: "EXPENSE" },
      ],
    });
    expect(preview.rows[0].suggestedCategoryId).toBe("cat-comida");
    expect(preview.rows[1]).toMatchObject({ status: "ERROR", error: "Falta la descripción." });
    expect(preview.rows[2]).toMatchObject({ status: "ERROR", error: "El monto es cero." });
  });

  it("recorta la descripción al largo que se guarda: reimportar una línea larga la detecta como duplicada", () => {
    const long = "x".repeat(250);
    const first = buildImportPreview({ rows: [["01/12/2026", long, "-5"]], mapping: { date: 0, description: 1, amount: 2, hasHeader: false }, signMode: "SIGNED", existingFingerprints: new Set(), rules: [] });
    expect(first.rows[0].description).toHaveLength(200);
    const saved = new Set([movementFingerprint("EXPENSE", d("2026-12-01"), 500, first.rows[0].description)]);
    const again = buildImportPreview({ rows: [["01/12/2026", long, "-5"]], mapping: { date: 0, description: 1, amount: 2, hasHeader: false }, signMode: "SIGNED", existingFingerprints: saved, rules: [] });
    expect(again.rows[0].status).toBe("DUPLICATE");
  });
});

