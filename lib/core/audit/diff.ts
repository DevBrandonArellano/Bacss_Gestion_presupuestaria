export interface AuditFieldChange {
  field: string;
  before: string | null;
  after: string | null;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const show = (value: unknown): string | null => {
  if (value === undefined || value === null) return null;
  return typeof value === "string" || typeof value === "number" || typeof value === "boolean" ? String(value) : JSON.stringify(value);
};

/**
 * Diferencia campo a campo entre el `before` y el `after` de una entrada de
 * auditoría (JSON libre). Solo devuelve lo que cambió, ordenado por campo.
 */
export function diffAuditValues(before: unknown, after: unknown): AuditFieldChange[] {
  const bothMissing = (before === null || before === undefined) && (after === null || after === undefined);
  if (bothMissing) return [];
  const empty = (value: unknown) => value === null || value === undefined;
  if ((!isRecord(before) && !empty(before)) || (!isRecord(after) && !empty(after))) {
    const b = JSON.stringify(before ?? null);
    const a = JSON.stringify(after ?? null);
    return b === a ? [] : [{ field: "valor", before: empty(before) ? null : b, after: empty(after) ? null : a }];
  }
  const b = (before ?? {}) as Record<string, unknown>;
  const a = (after ?? {}) as Record<string, unknown>;
  return [...new Set([...Object.keys(b), ...Object.keys(a)])]
    .sort()
    .filter((field) => JSON.stringify(b[field] ?? null) !== JSON.stringify(a[field] ?? null))
    .map((field) => ({ field, before: show(b[field]), after: show(a[field]) }));
}
