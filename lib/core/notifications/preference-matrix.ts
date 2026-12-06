import type { NotificationChannel } from "@/lib/core/notifications/types";

/** Tipos de alerta del motor (`BudgetAlertType`) que la persona puede configurar. */
export const ALERT_TYPES = [
  { value: "THRESHOLD", label: "Umbral de gasto", description: "Una categoría superó un porcentaje de su presupuesto." },
  { value: "PROJECTION", label: "Proyección", description: "Al ritmo actual, la categoría se excederá antes del cierre." },
  { value: "VELOCITY", label: "Ritmo de gasto", description: "Se está gastando más rápido de lo esperado." },
  { value: "IDLE", label: "Bajo uso", description: "Una categoría casi no se está usando." },
] as const;

export type ConfigurableAlertType = (typeof ALERT_TYPES)[number]["value"];

/** Canales que hoy tienen implementación (WhatsApp y Push quedan fuera del alcance). */
export const CONFIGURABLE_CHANNELS = ["INAPP", "EMAIL"] as const satisfies readonly NotificationChannel[];

export type ConfigurableChannel = (typeof CONFIGURABLE_CHANNELS)[number];

export interface PreferenceRow {
  channel: NotificationChannel;
  alertType: string;
  enabled: boolean;
}

/**
 * Valor sin preferencia guardada: dentro de la app se avisa (no sale de ella);
 * los canales externos son opt-in — nunca se manda un correo a quien no lo pidió.
 */
export function defaultEnabled(channel: NotificationChannel): boolean {
  return channel === "INAPP";
}

export function resolvePreference(rows: PreferenceRow[], channel: NotificationChannel, alertType: string): boolean {
  const row = rows.find((r) => r.channel === channel && r.alertType === alertType);
  return row ? row.enabled : defaultEnabled(channel);
}

export interface PreferenceMatrixRow {
  alertType: ConfigurableAlertType;
  label: string;
  description: string;
  channels: Record<ConfigurableChannel, boolean>;
}

export function buildPreferenceMatrix(rows: PreferenceRow[]): PreferenceMatrixRow[] {
  return ALERT_TYPES.map((type) => ({
    alertType: type.value,
    label: type.label,
    description: type.description,
    channels: Object.fromEntries(
      CONFIGURABLE_CHANNELS.map((channel) => [channel, resolvePreference(rows, channel, type.value)]),
    ) as Record<ConfigurableChannel, boolean>,
  }));
}

/** Nombre del checkbox de una celda de la matriz (lo comparten el formulario y la Server Action). */
export function preferenceFieldName(channel: ConfigurableChannel, alertType: string): string {
  return `pref:${channel}:${alertType}`;
}
