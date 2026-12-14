import type { AuditAction } from "@/lib/data/audit";
import type { Dictionary } from "@/lib/i18n/dictionary";
import { audit } from "@/lib/i18n/messages/audit";

/**
 * Textos de la auditoría: viven en `lib/i18n/messages/audit.ts` (cuatro idiomas).
 * `Record` exhaustivo: una acción nueva sin texto no compila.
 */
export const AUDIT_ACTION_LABELS: Record<AuditAction, string> = audit.es.actions;

/** Nombre del tipo de entidad en español; el test de cobertura exige uno por cada `entityType` auditado. */
export const AUDIT_ENTITY_LABELS: Record<string, string> = audit.es.entities;

export function auditActionLabel(d: Dictionary, action: string): string {
  return (d.audit.actions as Record<string, string>)[action] ?? action;
}

export function auditEntityLabel(d: Dictionary, entityType: string): string {
  return d.audit.entities[entityType] ?? entityType;
}

/** Nombre legible de los campos más comunes en `before`/`after`; los demás se muestran tal cual. */
export function auditFieldLabel(d: Dictionary, field: string): string {
  return d.audit.fields[field] ?? field;
}
