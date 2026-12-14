import { MAX_DESCRIPTION_LENGTH } from "@/lib/core/import/limits";
import type { Cents } from "@/lib/core/money";
import { normalizeText, parseAmountCents, parseDateOnly } from "@/lib/core/import/values";

export type MovementKind = "EXPENSE" | "INCOME";

/** SIGNED: negativo = gasto, positivo = ingreso. ALL_EXPENSES: todo es gasto (valor absoluto). */
export type SignMode = "SIGNED" | "ALL_EXPENSES";

export interface ColumnMapping {
  date: number;
  description: number;
  amount: number;
  hasHeader: boolean;
}

export interface CategoryRuleInput {
  pattern: string;
  categoryId: string;
  kind: MovementKind;
}

export type PreviewStatus = "OK" | "DUPLICATE" | "ERROR";

/** Motivo de una fila con error; la interfaz lo traduce (`error` queda en español para registros y tests). */
export type PreviewErrorCode = "invalidDate" | "invalidAmount" | "zeroAmount" | "missingDescription";

export interface PreviewRow {
  /** Número de línea en el archivo (1 = primera fila, incluido el encabezado). */
  line: number;
  status: PreviewStatus;
  error: string | null;
  errorCode: PreviewErrorCode | null;
  /** Valor del archivo que causó el error (fecha o monto inválido). */
  errorValue: string | null;
  date: Date | null;
  description: string;
  kind: MovementKind | null;
  /** Siempre positivo; el signo lo da `kind`. */
  amountCents: Cents | null;
  suggestedCategoryId: string | null;
}

export interface ImportPreview {
  rows: PreviewRow[];
  summary: { ok: number; duplicates: number; errors: number };
}

/**
 * Huella para detectar duplicados: tipo + fecha + monto + descripción
 * normalizada. Dos compras iguales el mismo día se ven como duplicadas: es
 * preferible pedir una revisión a importar dos veces el extracto.
 */
export function movementFingerprint(kind: MovementKind, date: Date, amountCents: Cents, description: string): string {
  return [kind, date.toISOString().slice(0, 10), Math.abs(amountCents), normalizeText(description)].join("|");
}

const HEADER_HINTS: Record<"date" | "description" | "amount", string[]> = {
  date: ["fecha", "date", "dia"],
  description: ["descripcion", "concepto", "detalle", "description", "details", "glosa", "movimiento", "referencia"],
  amount: ["importe", "monto", "valor", "amount", "cantidad"],
};

export function guessMapping(header: string[]): { date: number | null; description: number | null; amount: number | null } {
  const normalized = header.map(normalizeText);
  const find = (hints: string[]) => {
    const index = normalized.findIndex((column) => hints.some((hint) => column.includes(hint)));
    return index === -1 ? null : index;
  };
  return { date: find(HEADER_HINTS.date), description: find(HEADER_HINTS.description), amount: find(HEADER_HINTS.amount) };
}

/** Reglas ordenadas de más específica (patrón más largo) a menos. */
function compileRules(rules: CategoryRuleInput[]) {
  return rules
    .map((rule) => ({ ...rule, normalized: normalizeText(rule.pattern) }))
    .filter((rule) => rule.normalized !== "")
    .sort((a, b) => b.normalized.length - a.normalized.length);
}

export function buildImportPreview(input: {
  rows: string[][];
  mapping: ColumnMapping;
  signMode: SignMode;
  existingFingerprints: Set<string>;
  rules: CategoryRuleInput[];
}): ImportPreview {
  const { rows, mapping, signMode, existingFingerprints } = input;
  const rules = compileRules(input.rules);
  const seen = new Set<string>();
  const result: PreviewRow[] = [];
  const offset = mapping.hasHeader ? 1 : 0;

  rows.slice(offset).forEach((cells, index) => {
    const line = index + offset + 1;
    const rawDate = cells[mapping.date] ?? "";
    const rawAmount = cells[mapping.amount] ?? "";
    const description = (cells[mapping.description] ?? "").trim().slice(0, MAX_DESCRIPTION_LENGTH);
    const error = (message: string, code: PreviewErrorCode, value: string | null = null): PreviewRow => ({
      line,
      status: "ERROR",
      error: message,
      errorCode: code,
      errorValue: value,
      date: null,
      description,
      kind: null,
      amountCents: null,
      suggestedCategoryId: null,
    });

    const date = parseDateOnly(rawDate);
    if (!date) return result.push(error(`Fecha inválida: «${rawDate}».`, "invalidDate", rawDate));
    const signed = parseAmountCents(rawAmount);
    if (signed === null) return result.push(error(`Monto inválido: «${rawAmount}».`, "invalidAmount", rawAmount));
    if (signed === 0) return result.push(error("El monto es cero.", "zeroAmount"));
    if (description === "") return result.push(error("Falta la descripción.", "missingDescription"));

    const kind: MovementKind = signMode === "ALL_EXPENSES" || signed < 0 ? "EXPENSE" : "INCOME";
    const amountCents = Math.abs(signed);
    const fingerprint = movementFingerprint(kind, date, amountCents, description);
    const isDuplicate = existingFingerprints.has(fingerprint) || seen.has(fingerprint);
    seen.add(fingerprint);

    const normalizedDescription = normalizeText(description);
    const rule = rules.find((r) => r.kind === kind && normalizedDescription.includes(r.normalized));

    result.push({
      line,
      status: isDuplicate ? "DUPLICATE" : "OK",
      error: null,
      errorCode: null,
      errorValue: null,
      date,
      description,
      kind,
      amountCents,
      suggestedCategoryId: rule?.categoryId ?? null,
    });
  });

  return {
    rows: result,
    summary: {
      ok: result.filter((r) => r.status === "OK").length,
      duplicates: result.filter((r) => r.status === "DUPLICATE").length,
      errors: result.filter((r) => r.status === "ERROR").length,
    },
  };
}
